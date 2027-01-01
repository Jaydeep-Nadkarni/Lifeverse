package com.lifeverse.lifeverse

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReelsLimitTest {
    private val ten = ReelsLimit(ReelsChoice(on = true, perDay = 10))

    private fun ReelsLimit.choose(on: Boolean, perDay: Int, watched: Int, bought: Int = 0) =
        choose(ReelsChoice(on, perDay), watched, bought, TODAY, TOMORROW)

    @Test
    fun `the last one can be watched, and the next one cannot`() {
        assertTrue(ten.allows(1, watched = 9, bought = 0))
        assertTrue("the same video again", ten.allows(0, watched = 10, bought = 0))
        assertFalse(ten.allows(1, watched = 10, bought = 0))
        assertTrue(ten.allows(1, watched = 10, bought = 5))
        assertTrue(ReelsLimit(ReelsChoice(false, 10)).allows(1, watched = 500, bought = 0))
        assertFalse(ReelsLimit(ReelsChoice(true, 0)).allows(1, watched = 0, bought = 0))
    }

    @Test
    fun `an easier limit waits until tomorrow once the number is reached`() {
        val waiting = ten.choose(on = true, perDay = 30, watched = 10)
        assertEquals(10, waiting.on(TODAY).choice.perDay)
        assertEquals(ReelsLimit(ReelsChoice(true, 30)), waiting.on(TOMORROW))
        assertTrue(ten.choose(on = false, perDay = 10, watched = 10).on(TODAY).choice.on)
        assertFalse(ten.choose(on = false, perDay = 10, watched = 10).on(TOMORROW).choice.on)
    }

    @Test
    fun `before that, and when it gets stricter, a change counts at once`() {
        assertEquals(30, ten.choose(on = true, perDay = 30, watched = 9).choice.perDay)
        assertEquals(30, ten.choose(on = true, perDay = 30, watched = 10, bought = 5).choice.perDay)
        assertEquals(5, ten.choose(on = true, perDay = 5, watched = 10).choice.perDay)
        val waiting = ten.choose(on = true, perDay = 30, watched = 10)
        assertEquals("a new choice replaces it", ten, waiting.choose(true, 10, watched = 10))
    }

    private companion object {
        const val TODAY = "2027-01-31"
        const val TOMORROW = "2027-02-01"
    }
}
