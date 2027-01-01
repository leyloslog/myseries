package com.leylos.myphotos

import android.content.Context
import android.media.ExifInterface
import android.provider.MediaStore.Images.Media
import android.util.Log
import java.io.File
import java.text.ParsePosition
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.concurrent.Callable
import java.util.concurrent.Executors

/**
 * 갤러리가 찍은 날짜를 비워 둔 사진의 날짜를 파일에서 직접 읽는다.
 *
 * Android는 시간대 기록이 없는 사진을 다른 기기에서 옮겨 오면 찍은 날짜를 비워 둔다.
 * 그대로 두면 휴대폰에 넣은 날이 찍은 날이 된다. 한 번 읽은 것은 적어 두고 다시 읽지 않는다.
 */
object TakenDates {
    private class Row(val id: String, val path: String, val changed: Long)

    /** 사진 id → 찍은 때(밀리초). */
    @Synchronized
    fun find(context: Context): Map<String, Long> {
        val rows = blank(context)
        val file = File(context.noBackupFilesDir, "taken_dates.txt")
        val known = HashMap<String, Long>()
        if (file.exists()) file.forEachLine { line ->
            val cut = line.lastIndexOf(' ')
            line.substring(cut + 1).toLongOrNull()?.let { if (cut > 0) known[line.substring(0, cut)] = it }
        }
        val fresh = rows.filter { key(it) !in known }
        if (fresh.isNotEmpty()) {
            val pool = Executors.newFixedThreadPool(4)
            try {
                val found = pool.invokeAll(fresh.map { Callable { read(it.path) } })
                fresh.forEachIndexed { i, row -> found[i].get()?.let { known[key(row)] = it } }
            } finally {
                pool.shutdown()
            }
            val temp = File(file.path + ".tmp")
            temp.writeText(rows.mapNotNull { r -> known[key(r)]?.let { "${key(r)} $it\n" } }.joinToString(""))
            temp.renameTo(file)
        }
        return rows.mapNotNull { r -> known[key(r)]?.takeIf { it > 0 }?.let { r.id to it } }.toMap()
    }

    private fun key(row: Row) = "${row.id} ${row.changed}"

    /** 화면 캡처에 주로 쓰는 PNG에는 찍은 날짜가 없어 빼 둔다. */
    private fun blank(context: Context): List<Row> {
        val rows = mutableListOf<Row>()
        context.contentResolver.query(
            Media.EXTERNAL_CONTENT_URI,
            arrayOf(Media._ID, Media.DATA, Media.DATE_MODIFIED),
            "(${Media.DATE_TAKEN} IS NULL OR ${Media.DATE_TAKEN} = 0) AND ${Media.MIME_TYPE} NOT IN ('image/png', 'image/gif')",
            null,
            null,
        )?.use { c ->
            while (c.moveToNext()) c.getString(1)?.let { rows += Row(c.getString(0), it, c.getLong(2)) }
        }
        return rows
    }

    /** 날짜가 적혀 있지 않으면 0, 파일을 못 읽었으면 다음에 다시 보도록 null. */
    private fun read(path: String): Long? = try {
        val text = ExifInterface(path).getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL)
        val format = SimpleDateFormat("yyyy:MM:dd HH:mm:ss", Locale.US).apply { isLenient = false }
        val at = text?.let { format.parse(it, ParsePosition(0))?.time } ?: 0
        // 시계가 잘못 맞춰진 카메라의 앞날 날짜는 믿지 않는다.
        if (at > System.currentTimeMillis() + 86_400_000L) 0 else at
    } catch (e: Exception) {
        Log.w("photo_tidy", "찍은 날짜를 읽지 못함 $path", e)
        null
    }
}
