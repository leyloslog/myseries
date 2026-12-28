package com.soyellll.photo_tidy

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.provider.MediaStore
import kotlin.concurrent.thread

/** 하루에 한 번, 마지막 정리 뒤에 생긴 사진을 세어 많이 쌓였으면 한 번만 알린다. 사진은 열지 않는다. */
class NewPhotosJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        thread {
            try {
                check(this)
            } finally {
                jobFinished(params, false)
            }
        }
        return true
    }

    override fun onStopJob(params: JobParameters) = false

    companion object {
        private const val ID = 7304
        private const val CHANNEL = "new_photos"

        private fun prefs(c: Context) = c.getSharedPreferences("new_photos", Context.MODE_PRIVATE)

        fun set(c: Context, on: Boolean, since: Long, atLeast: Int) {
            val jobs = c.getSystemService(JobScheduler::class.java)
            // 정리했거나 껐으면 앞서 띄운 알림은 맞지 않는다.
            c.getSystemService(NotificationManager::class.java).cancel(ID)
            if (!on) {
                jobs.cancel(ID)
                return
            }
            prefs(c).edit().putLong("since", since).putInt("atLeast", atLeast).apply()
            jobs.schedule(
                JobInfo.Builder(ID, ComponentName(c, NewPhotosJob::class.java))
                    .setPeriodic(24 * 60 * 60 * 1000L)
                    .setPersisted(true)
                    .build(),
            )
        }

        private fun check(c: Context) {
            val p = prefs(c)
            val since = p.getLong("since", 0)
            if (since == 0L || p.getLong("told", 0) == since) return
            val count = c.contentResolver.query(
                MediaStore.Files.getContentUri("external"),
                arrayOf(MediaStore.MediaColumns._ID),
                "${MediaStore.Files.FileColumns.MEDIA_TYPE} IN (1, 3) AND ${MediaStore.MediaColumns.DATE_ADDED} > ?",
                arrayOf((since / 1000).toString()),
                null,
            )?.use { it.count } ?: 0
            if (count < p.getInt("atLeast", 50)) return

            val manager = c.getSystemService(NotificationManager::class.java)
            if (!manager.areNotificationsEnabled()) return
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL, c.getString(R.string.new_channel), NotificationManager.IMPORTANCE_DEFAULT),
            )
            manager.notify(
                ID,
                Notification.Builder(c, CHANNEL)
                    .setSmallIcon(R.drawable.ic_scan)
                    .setContentTitle(c.getString(R.string.new_title, count))
                    .setContentText(c.getString(R.string.new_text))
                    .setAutoCancel(true)
                    .setContentIntent(
                        PendingIntent.getActivity(
                            c, 1,
                            c.packageManager.getLaunchIntentForPackage(c.packageName),
                            PendingIntent.FLAG_IMMUTABLE,
                        ),
                    )
                    .build(),
            )
            p.edit().putLong("told", since).apply()
        }
    }
}
