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
import java.util.Calendar
import org.json.JSONArray
import org.json.JSONObject

/**
 * Reminds of tasks, of the day and of getting up, also when the app is closed.
 *
 * Only the next moment has an alarm, and Android keeps it. What it says was saved here while the
 * app was open, so no connection is needed. Everything is off until the user switches it on.
 */
class Reminders(private val context: Context) {
    companion object {
        /** The page shows its own reminders while it is in front. */
        var isAppInFront = false

        private const val ACTIVE = "active"
        private const val SEEN_UNTIL = "seenUntil"
        private const val TASKS = "taskList"
        private const val HAS_WAKE_GOAL = "hasWakeGoal"
        private const val WAKE_DONE_ON = "wakeDoneOn"
        private const val DAY_DONE_ON = "dayDoneOn"
        private const val CALM_CHANNEL = "day"
        private const val TIMED_CHANNEL = "timed"
        private const val WAKE_CHANNEL = "wake"
        // The phone was off. What is older than this helps nobody any more.
        private const val TOO_OLD_MS = 2 * 60 * 60_000L
        private const val ALARM = 2
        private const val FIRST_ID = 10
    }

    private val saved = context.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private val alarms = context.getSystemService(AlarmManager::class.java)
    private val notifications = context.getSystemService(NotificationManager::class.java)

    private fun isOn(kind: ReminderKind) = saved.getBoolean("${kind.key}On", false)
    private fun minutesOf(kind: ReminderKind) = saved.getInt("${kind.key}At", kind.usualMinutes)

    fun status() = mapOf(
        "allowed" to notifications.areNotificationsEnabled(),
        "exact" to canBeExact(),
        "kinds" to ReminderKind.entries.associate {
            it.key to mapOf("on" to isOn(it), "minutes" to minutesOf(it))
        },
    )

    /** `minutes` is null where the time is not chosen here: for tasks and for getting up. */
    fun set(kind: ReminderKind, on: Boolean, minutes: Int?) {
        val edit = saved.edit().putBoolean("${kind.key}On", on)
        if (minutes != null) edit.putInt("${kind.key}At", minutes)
        edit.apply()
        schedule()
    }

    /** The open tasks with a time in the next days, each with how long until then. */
    fun followTasks(tasks: List<Map<String, Any?>>) {
        val now = System.currentTimeMillis()
        val list = JSONArray()
        for (task in tasks) {
            list.put(
                JSONObject()
                    .put("id", task["id"])
                    .put("title", task["title"])
                    .put("at", now + (task["inMs"] as Number).toLong()),
            )
        }
        saved.edit().putBoolean(ACTIVE, true).putString(TASKS, list.toString()).apply()
        schedule()
    }

    /** What the day looks like: when to get up, and what needs no reminder any more. */
    fun followDay(day: String, wakeMinutes: Int?, isUp: Boolean, isDone: Boolean) {
        val edit = saved.edit().putBoolean(ACTIVE, true)
        edit.putBoolean(HAS_WAKE_GOAL, wakeMinutes != null)
        if (wakeMinutes != null) edit.putInt("${ReminderKind.WAKE.key}At", wakeMinutes)
        if (isUp) edit.putString(WAKE_DONE_ON, day) else edit.remove(WAKE_DONE_ON)
        if (isDone) edit.putString(DAY_DONE_ON, day) else edit.remove(DAY_DONE_ON)
        edit.apply()
        schedule()
    }

    /** Signed out: nothing of the last user may show up. The chosen times stay. */
    fun clear() {
        saved.edit().putBoolean(ACTIVE, false).remove(TASKS).remove(WAKE_DONE_ON)
            .remove(DAY_DONE_ON).apply()
        alarms.cancel(alarm())
        ReminderKind.entries.forEach { notifications.cancel(FIRST_ID + it.ordinal) }
        notifications.activeNotifications.filter { it.tag != null }
            .forEach { notifications.cancel(it.tag, it.id) }
    }

    fun schedule() {
        val now = System.currentTimeMillis()
        // A reminder that is switched on after its time must not come late today.
        saved.edit().putLong(SEEN_UNTIL, now).apply()
        alarms.cancel(alarm())
        val at = plan().next(now) ?: return
        if (canBeExact()) {
            alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm())
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm())
        }
    }

    /** The alarm, or a phone that was off: shows what fell due since the last time. */
    fun remind() {
        val now = System.currentTimeMillis()
        // A clock that was set back must not repeat anything.
        val from = saved.getLong(SEEN_UNTIL, now).coerceIn(now - TOO_OLD_MS, now)
        val (kinds, tasks) = plan().due(from, now)
        if (!isAppInFront) {
            kinds.forEach(::show)
            tasks.forEach(::show)
        }
        schedule()
    }

    private fun plan(): ReminderPlan {
        if (!saved.getBoolean(ACTIVE, false)) return ReminderPlan(emptyList(), emptyList())
        val daily = ReminderKind.entries.filter {
            val hasTime = when (it) {
                ReminderKind.TASKS -> false // Each has its own.
                ReminderKind.WAKE -> saved.getBoolean(HAS_WAKE_GOAL, false)
                else -> true
            }
            hasTime && isOn(it)
        }.map {
            DailyReminder(
                it,
                minutesOf(it),
                weekday = if (it == ReminderKind.REPORT) Calendar.SUNDAY else null,
                doneOn = when (it) {
                    ReminderKind.WAKE -> saved.getString(WAKE_DONE_ON, null)
                    ReminderKind.EVENING -> saved.getString(DAY_DONE_ON, null)
                    else -> null
                },
            )
        }
        return ReminderPlan(daily, if (isOn(ReminderKind.TASKS)) savedTasks() else emptyList())
    }

    private fun savedTasks(): List<TaskReminder> {
        val list = JSONArray(saved.getString(TASKS, null) ?: "[]")
        return (0 until list.length()).map { list.getJSONObject(it) }
            .map { TaskReminder(it.getString("id"), it.getString("title"), it.getLong("at")) }
    }

    private fun alarm(): PendingIntent = PendingIntent.getBroadcast(
        context,
        ALARM,
        Intent(context, ReminderReceiver::class.java),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun canBeExact() =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()

    private fun show(kind: ReminderKind) {
        val (title, text) = when (kind) {
            ReminderKind.WAKE -> R.string.wake_title to R.string.wake_text
            ReminderKind.MORNING -> R.string.morning_title to R.string.morning_text
            ReminderKind.EVENING -> R.string.evening_title to R.string.evening_text
            ReminderKind.REPORT -> R.string.report_title to R.string.report_text
            ReminderKind.TASKS -> return
        }
        val channel = if (kind == ReminderKind.WAKE) WAKE_CHANNEL else CALM_CHANNEL
        notifications.notify(
            FIRST_ID + kind.ordinal,
            notification(channel, context.getString(title), context.getString(text), kind.path),
        )
    }

    private fun show(task: TaskReminder) {
        val text = context.getString(R.string.task_text)
        notifications.notify(
            task.id,
            FIRST_ID + ReminderKind.TASKS.ordinal,
            notification(TIMED_CHANNEL, task.title, text, ReminderKind.TASKS.path),
        )
    }

    /** Separate, so that each can be made silent in the phone's settings. */
    private fun createChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val calm = NotificationManager.IMPORTANCE_DEFAULT
        val urgent = NotificationManager.IMPORTANCE_HIGH
        notifications.createNotificationChannels(
            listOf(
                Triple(CALM_CHANNEL, R.string.channel_day, calm),
                Triple(TIMED_CHANNEL, R.string.channel_tasks, urgent),
                Triple(WAKE_CHANNEL, R.string.channel_wake, urgent),
            ).map { (id, name, importance) ->
                NotificationChannel(id, context.getString(name), importance)
                    .apply { enableVibration(importance == urgent) }
            },
        )
    }

    private fun notification(
        channel: String,
        title: String,
        text: String,
        path: String,
    ): Notification {
        createChannels()
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(context, channel)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context)
                .setPriority(
                    if (channel == CALM_CHANNEL) Notification.PRIORITY_DEFAULT
                    else Notification.PRIORITY_HIGH,
                )
                .setDefaults(Notification.DEFAULT_ALL)
        }
        return builder
            .setSmallIcon(R.drawable.ic_focus_alert)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setCategory(Notification.CATEGORY_REMINDER)
            // Others may see the locked screen. Titles of tasks are the user's own business.
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(OpenApp.pending(context, path))
            .setAutoCancel(true)
            .build()
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // After a restart, an update or a change of the clock, the alarm has to be set again. The
        // same step also shows what was missed meanwhile.
        Reminders(context).remind()
    }
}
