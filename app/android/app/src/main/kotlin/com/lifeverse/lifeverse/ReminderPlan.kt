package com.lifeverse.lifeverse

import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

/** `path` is the page that a tap opens. */
enum class ReminderKind(val key: String, val usualMinutes: Int, val path: String) {
    WAKE("wake", 11 * 60, "/"),
    MORNING("morning", 8 * 60, "/"),
    EVENING("evening", 20 * 60 + 30, "/"),
    REPORT("report", 18 * 60, "/report"),
    TASKS("tasks", 0, "/tasks"),
}

/** At `minutes` after midnight, every day or only on one (Calendar.SUNDAY). `doneOn` is left out. */
data class DailyReminder(
    val kind: ReminderKind,
    val minutes: Int,
    val weekday: Int? = null,
    val doneOn: String? = null,
)

data class TaskReminder(val id: String, val title: String, val at: Long)

/** When to remind of what. All times are on the phone's clock and in its timezone. */
class ReminderPlan(
    private val daily: List<DailyReminder>,
    private val tasks: List<TaskReminder>,
    private val zone: TimeZone = TimeZone.getDefault(),
) {
    private companion object {
        const val DAYS_AHEAD = 8
    }

    /** The first moment after `now` that has something to say, or null. */
    fun next(now: Long): Long? {
        val days = daily.mapNotNull { reminder ->
            (0..DAYS_AHEAD).firstNotNullOfOrNull { ahead -> at(reminder, now, ahead)?.takeIf { it > now } }
        }
        return (days + tasks.map { it.at }.filter { it > now }).minOrNull()
    }

    /** What fell due after `from` and until `now`. */
    fun due(from: Long, now: Long): Pair<List<ReminderKind>, List<TaskReminder>> {
        val kinds = daily.filter { reminder ->
            listOf(-1, 0).any { ahead -> at(reminder, now, ahead)?.let { it in (from + 1)..now } ?: false }
        }
        return kinds.map { it.kind } to tasks.filter { it.at in (from + 1)..now }
    }

    private fun at(reminder: DailyReminder, now: Long, ahead: Int): Long? {
        val moment = Calendar.getInstance(zone).apply {
            timeInMillis = now
            add(Calendar.DATE, ahead)
            set(Calendar.HOUR_OF_DAY, reminder.minutes / 60)
            set(Calendar.MINUTE, reminder.minutes % 60)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        if (reminder.weekday != null && moment[Calendar.DAY_OF_WEEK] != reminder.weekday) return null
        val day = "%04d-%02d-%02d".format(
            Locale.US,
            moment[Calendar.YEAR],
            moment[Calendar.MONTH] + 1,
            moment[Calendar.DATE],
        )
        return moment.timeInMillis.takeIf { day != reminder.doneOn }
    }
}
