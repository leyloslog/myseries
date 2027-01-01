package com.leylos.myphotos

import android.Manifest
import android.app.Activity
import android.content.ContentUris
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Log
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import kotlin.concurrent.thread

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger

        MethodChannel(messenger, "photo_tidy/background").setMethodCallHandler { call, result ->
            val done = call.argument<Int>("done") ?: 0
            val total = call.argument<Int>("total") ?: 0
            when (call.method) {
                "start" -> {
                    if (Build.VERSION.SDK_INT >= 33) {
                        // 거절해도 정리는 이어진다. 알림만 보이지 않는다.
                        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 71)
                    }
                    try {
                        ScanService.start(this, done, total)
                        result.success(null)
                    } catch (e: Exception) {
                        result.error("background", e.message, null)
                    }
                }
                "progress" -> {
                    ScanService.progress(this, done, total)
                    result.success(null)
                }
                "finish" -> {
                    ScanService.finish(this, done, call.argument<Boolean>("away") ?: false)
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }

        MethodChannel(messenger, "photo_tidy/dates").setMethodCallHandler { call, result ->
            if (call.method == "find") {
                thread {
                    val found = runCatching { TakenDates.find(applicationContext) }
                    Handler(Looper.getMainLooper()).post {
                        found.fold({ result.success(it) }, { result.error("dates", it.message, null) })
                    }
                }
            } else {
                result.notImplemented()
            }
        }

        MethodChannel(messenger, "photo_tidy/reminder").setMethodCallHandler { call, result ->
            if (call.method == "set") {
                NewPhotosJob.set(
                    this,
                    call.argument<Boolean>("on") ?: false,
                    call.argument<Number>("since")?.toLong() ?: 0,
                    call.argument<Int>("atLeast") ?: 50,
                )
                result.success(null)
            } else {
                result.notImplemented()
            }
        }

        MethodChannel(messenger, "photo_tidy/albums").setMethodCallHandler { call, result ->
            if (call.method == "make" && moving == null) {
                startMoving(call.argument("albums"), call.argument<String>("folder")!!, result)
            } else {
                result.notImplemented()
            }
        }
    }

    /** 뒤로 가기로 앱을 나가도 엔진을 끄지 않아야 정리가 이어진다. */
    override fun popSystemNavigator(): Boolean = moveTaskToBack(true)

    // ---- 앨범 만들기: Android의 앨범은 폴더라서 사진을 그 폴더로 옮긴다. ----

    private class Target(val id: String, val uri: Uri, val folder: String)

    private class Moving(val batches: List<List<Target>>, val result: MethodChannel.Result) {
        var next = 0
        val moved = mutableListOf<String>()
    }

    private var moving: Moving? = null

    private fun startMoving(albums: List<Map<String, Any>>?, folder: String, result: MethodChannel.Result) {
        val targets = albums.orEmpty().flatMap { album ->
            // 폴더 이름에 쓸 수 없는 글자를 뺀다.
            val name = (album["name"] as String).replace(Regex("""[\\/:*?"<>|]"""), " ")
                // 점으로 시작하는 폴더는 갤러리에서 숨는다.
                .trim { it == '.' || it.isWhitespace() }.ifEmpty { "_" }
            val video = album["video"] as List<*>
            (album["ids"] as List<*>).mapIndexed { i, id ->
                val table = if (video[i] == true) MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                Target(id as String, ContentUris.withAppendedId(table, id.toLong()), "Pictures/$folder/$name/")
            }
        }
        // MediaStore는 한 번에 2,000개까지만 허락을 묻는다.
        moving = Moving(targets.chunked(2000), result)
        askNext()
    }

    private fun askNext() {
        val m = moving ?: return
        if (m.next >= m.batches.size) return finishMoving()
        try {
            val ask = MediaStore.createWriteRequest(contentResolver, m.batches[m.next].map { it.uri })
            startIntentSenderForResult(ask.intentSender, MOVE, null, 0, 0, 0)
        } catch (e: Exception) {
            moving = null
            m.result.error("albums", e.message, null)
        }
    }

    private fun finishMoving() {
        val m = moving ?: return
        moving = null
        m.result.success(m.moved)
    }

    @Deprecated("FlutterActivity는 ComponentActivity가 아니라 이 방식으로 결과를 받는다")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != MOVE) {
            @Suppress("DEPRECATION")
            return super.onActivityResult(requestCode, resultCode, data)
        }
        val m = moving ?: return
        if (resultCode != Activity.RESULT_OK) return finishMoving()
        val batch = m.batches[m.next++]
        thread {
            val ok = mutableListOf<String>()
            for (target in batch) {
                try {
                    val to = ContentValues().apply { put(MediaStore.MediaColumns.RELATIVE_PATH, target.folder) }
                    if (contentResolver.update(target.uri, to, null, null) > 0) ok += target.id
                } catch (e: Exception) {
                    // 그사이 지워졌거나 옮길 수 없는 사진은 제자리에 둔다.
                    Log.w("photo_tidy", "옮기지 못함 ${target.uri}", e)
                }
            }
            Handler(Looper.getMainLooper()).post {
                m.moved += ok
                askNext()
            }
        }
    }

    private companion object {
        const val MOVE = 7301
    }
}
