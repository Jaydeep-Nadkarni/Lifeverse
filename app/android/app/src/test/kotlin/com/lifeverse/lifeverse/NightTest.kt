package com.lifeverse.lifeverse

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class NightTest {
    private fun hours(vararg times: Double) = times.map { (it * 3_600_000).toLong() }
    private val three = 27 * 3_600_000L // 3 am, counted from midnight of the day before.

    @Test
    fun `the night ends when the longest pause ends`() {
        val used = hours(19.0, 23.5, 24.5, 32.25, 33.0, 36.5)
        assertEquals(hours(32.25).single(), Night.end(used, three))
    }

    @Test
    fun `a look at the clock in the middle of the night is not the end of it`() {
        assertEquals(hours(34.0).single(), Night.end(hours(23.0, 28.0, 34.0), three))
    }

    @Test
    fun `a long day without the phone is not a night`() {
        assertEquals(hours(32.0).single(), Night.end(hours(25.0, 32.0, 33.0, 42.0), three))
    }

    @Test
    fun `without a long pause, or with one that ended too early, nothing is known`() {
        assertNull(Night.end(hours(22.0, 24.0, 26.0, 28.0), three))
        assertNull(Night.end(hours(18.0, 22.0, 24.0), three))
        assertNull(Night.end(emptyList(), three))
    }
}
