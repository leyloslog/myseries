package com.soyellll.photo_tidy

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.os.PowerManager
import android.util.Log

/**
 * 정리하는 동안 떠 있는 알림. 이 서비스가 있으면 앱을 나가거나 화면을 꺼도
 * 시스템이 앱을 멈추지 않는다. 분석은 앱 안에서 그대로 돈다.
 */
class ScanService : Service() {
    private var awake: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val done = intent?.getIntExtra("done", 0) ?: 0
        val total = intent?.getIntExtra("total", 0) ?: 0
        try {
            startForeground(ID, working(this, done, total), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } catch (e: IllegalStateException) {
            // 하루 한도(6시간)를 다 썼다. 앱이 꺼지지 않게 하고, 정리는 앱을 켜 둔 동안 이어진다.
            Log.w("photo_tidy", "백그라운드 정리를 시작하지 못함", e)
            stopSelf()
            return START_NOT_STICKY
        }
        up = true
        // 화면이 꺼져도 CPU가 잠들지 않게 한다. 시스템 한도(하루 6시간)에 맞춰 스스로 풀린다.
        awake = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "photo_tidy:scan")
            .apply { setReferenceCounted(false); acquire(6 * 60 * 60 * 1000L) }
        return START_NOT_STICKY
    }

    /** 최근 앱 목록에서 밀어 없애면 분석도 끝나므로 알림을 남기지 않는다. */
    override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

    override fun onTimeout(startId: Int, fgsType: Int) = stopSelf()

    override fun onDestroy() {
        up = false
        awake?.release()
        super.onDestroy()
    }

    companion object {
        private const val ID = 7302
        private const val CHANNEL = "scan"

        /** 서비스가 떠 있는지. 끝난 뒤에 진행 알림을 다시 띄우면 지워지지 않고 남는다. */
        @Volatile private var up = false

        fun start(context: Context, done: Int, total: Int) {
            context.getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(CHANNEL, context.getString(R.string.scan_channel), NotificationManager.IMPORTANCE_LOW),
            )
            context.startForegroundService(
                Intent(context, ScanService::class.java).putExtra("done", done).putExtra("total", total),
            )
        }

        fun progress(context: Context, done: Int, total: Int) {
            if (up) context.getSystemService(NotificationManager::class.java).notify(ID, working(context, done, total))
        }

        fun finish(context: Context, done: Int, away: Boolean) {
            context.stopService(Intent(context, ScanService::class.java))
            val manager = context.getSystemService(NotificationManager::class.java)
            manager.cancel(ID)
            // 앱을 보고 있으면 화면에 결과가 나오므로 알리지 않는다.
            if (away) {
                manager.notify(
                    ID + 1,
                    base(context).setContentTitle(context.getString(R.string.scan_done_title))
                        .setContentText(context.getString(R.string.scan_done_text, done))
                        .setAutoCancel(true).build(),
                )
            }
        }

        private fun working(context: Context, done: Int, total: Int): Notification =
            base(context).setContentTitle(context.getString(R.string.scan_title))
                .setContentText(context.getString(R.string.scan_progress, done, total))
                .setProgress(total, done, total == 0)
                .setOngoing(true).setOnlyAlertOnce(true).build()

        private fun base(context: Context) = Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_scan)
            .setContentIntent(
                PendingIntent.getActivity(
                    context, 0,
                    context.packageManager.getLaunchIntentForPackage(context.packageName),
                    PendingIntent.FLAG_IMMUTABLE,
                ),
            )
    }
}
