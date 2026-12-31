package com.lifeverse.lifeverse

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock

/**
 * Alerts once when a focus session's time is up, also when the app is closed.
 *
 * Android keeps the alarm, so nothing has to run meanwhile. The end time is saved because a restart
 * of the phone clears alarms.
 */
class FocusAlert(private val context: Context) {
    companion object {
        const val OPENED = "openedFromFocusAlert"
        private const val CHANNEL = "focus_end"
        private const val NOTIFICATION_ID = 1
        private const val ENABLED = "enabled"
        private const val SESSION = "session"
        private const val ENDS_AT = "endsAt"
        private const val TOLERANCE_MS = 5_000
    }

    private val saved = context.getSharedPreferences("focus_alert", Context.MODE_PRIVATE)
    private val alarms = context.getSystemService(AlarmManager::class.java)
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val alarm: PendingIntent
        get() = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, FocusAlertReceiver::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

    var enabled: Boolean
        get() = saved.getBoolean(ENABLED, false)
        set(value) {
            saved.edit().putBoolean(ENABLED, value).apply()
            setAlarm()
        }

    fun status() = mapOf("enabled" to enabled, "allowed" to isAllowed(), "exact" to canBeExact())

    /** Follows a running session. One that was already announced is not announced again. */
    fun follow(session: String, remainingMs: Long) {
        if (saved.getString(SESSION, null) == session && saved.getLong(ENDS_AT, 0) == 0L) return
        val endsAt = System.currentTimeMillis() + remainingMs
        saved.edit().putString(SESSION, session).putLong(ENDS_AT, endsAt).apply()
        notifications.cancel(NOTIFICATION_ID)
        setAlarm()
    }

    /** The server says that no session is running: its time is up, or it was stopped elsewhere. */
    fun settle() {
        val endsAt = saved.getLong(ENDS_AT, 0)
        if (endsAt - System.currentTimeMillis() > TOLERANCE_MS) cancel() else alert()
    }

    fun cancel() {
        alarms.cancel(alarm)
        saved.edit().remove(SESSION).remove(ENDS_AT).apply()
    }

    fun setAlarm() {
        val endsAt = saved.getLong(ENDS_AT, 0)
        alarms.cancel(alarm)
        if (!enabled || endsAt == 0L) return
        // Counted from now, so that a change of the phone's clock does not move it.
        val at = SystemClock.elapsedRealtime() + maxOf(0, endsAt - System.currentTimeMillis())
        if (canBeExact()) {
            alarms.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, alarm)
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, alarm)
        }
    }

    /** Either the alarm or the open app gets here first. Only the first one alerts. */
    fun alert() {
        if (saved.getLong(ENDS_AT, 0) == 0L) return
        saved.edit().remove(ENDS_AT).apply()
        alarms.cancel(alarm)
        if (enabled) notifications.notify(NOTIFICATION_ID, notification())
    }

    private fun canBeExact() =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()

    private fun isAllowed(): Boolean {
        if (!notifications.areNotificationsEnabled()) return false
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        val channel = notifications.getNotificationChannel(CHANNEL) ?: return true
        return channel.importance != NotificationManager.IMPORTANCE_NONE
    }

    private fun notification(): Notification {
        val open = context.packageManager.getLaunchIntentForPackage(context.packageName)!!
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(OPENED, true)
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            notifications.createNotificationChannel(
                NotificationChannel(CHANNEL, "Focus time is up", NotificationManager.IMPORTANCE_HIGH)
                    .apply { enableVibration(true) },
            )
            Notification.Builder(context, CHANNEL)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context)
                .setPriority(Notification.PRIORITY_HIGH)
                .setDefaults(Notification.DEFAULT_ALL)
        }
        return builder
            .setSmallIcon(R.drawable.ic_focus_alert)
            .setContentTitle("Focus time is up")
            .setContentText("Take a short break. Tap to see your result.")
            .setContentIntent(
                PendingIntent.getActivity(
                    context,
                    0,
                    open,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
                ),
            )
            .setAutoCancel(true)
            .build()
    }
}

class FocusAlertReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val alert = FocusAlert(context)
        // Only our own alarm has no action. The others mean that the alarm must be set again.
        if (intent.action == null) alert.alert() else alert.setAlarm()
    }
}
