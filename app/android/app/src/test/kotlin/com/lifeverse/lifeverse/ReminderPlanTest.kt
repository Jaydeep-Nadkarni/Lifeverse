package com.lifeverse.lifeverse

import java.util.Calendar
import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ReminderPlanTest {
    private val zone = TimeZone.getTimeZone("Asia/Kolkata")
    private val morning = DailyReminder(ReminderKind.MORNING, 8 * 60)

    /** In January 2027. The 3rd is a Sunday. */
    private fun at(day: Int, hour: Int, minute: Int = 0) = Calendar.getInstance(zone).apply {
        clear()
        set(2027, Calendar.JANUARY, day, hour, minute)
    }.timeInMillis

    private fun plan(vararg daily: DailyReminder, tasks: List<TaskReminder> = emptyList()) =
        ReminderPlan(daily.toList(), tasks, zone)

    @Test
    fun `comes today if the time is still ahead, and otherwise tomorrow`() {
        assertEquals(at(4, 8), plan(morning).next(at(4, 7)))
        assertEquals(at(5, 8), plan(morning).next(at(4, 8)))
        assertNull(plan().next(at(4, 7)))
    }

    @Test
    fun `the earliest of all comes next`() {
        val task = TaskReminder("t", "Call", at(4, 7, 30))
        val old = TaskReminder("o", "Old", at(3, 7, 30))
        assertEquals(task.at, plan(morning, tasks = listOf(old, task)).next(at(4, 7)))
    }

    @Test
    fun `the report comes only on its day of the week`() {
        val report = DailyReminder(ReminderKind.REPORT, 18 * 60, weekday = Calendar.SUNDAY)
        assertEquals(at(10, 18), plan(report).next(at(3, 18)))
        assertEquals(at(10, 18), plan(report).next(at(4, 9)))
        assertEquals(emptyList<ReminderKind>(), plan(report).due(at(4, 17), at(4, 19)).first)
    }

    @Test
    fun `what is done needs no reminder that day`() {
        val wake = DailyReminder(ReminderKind.WAKE, 9 * 60, doneOn = "2027-01-04")
        assertEquals(at(5, 9), plan(wake).next(at(4, 7)))
        assertEquals(emptyList<ReminderKind>(), plan(wake).due(at(4, 8), at(4, 10)).first)
    }

    @Test
    fun `each moment is due once, also across midnight`() {
        val late = DailyReminder(ReminderKind.EVENING, 23 * 60 + 50)
        val task = TaskReminder("t", "Call", at(5, 0, 5))
        val plan = plan(late, morning, tasks = listOf(task))
        val (kinds, tasks) = plan.due(at(4, 23, 40), at(5, 0, 10))
        assertEquals(listOf(ReminderKind.EVENING), kinds)
        assertEquals(listOf(task), tasks)
        assertEquals(emptyList<ReminderKind>(), plan.due(at(5, 0, 10), at(5, 1)).first)
    }
}
