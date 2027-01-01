package com.lifeverse.lifeverse

import org.junit.Assert.assertEquals
import org.junit.Test

class MoodTest {
    private fun moods(allowed: Int?, vararg watched: Int) = watched.map { Mood.of(it, allowed) }
    private val all = Mood.entries.toList()

    @Test
    fun `gets sleepy towards the user's own number`() {
        assertEquals(all, moods(20, 7, 8, 15, 20))
        assertEquals(Mood.ASLEEP, Mood.of(25, 20))
    }

    @Test
    fun `works without a limit, and with everything closed`() {
        assertEquals(all, moods(null, 0, 30, 50, 60))
        assertEquals(moods(0, 0, 1), listOf(Mood.FRESH, Mood.ASLEEP))
    }
}
