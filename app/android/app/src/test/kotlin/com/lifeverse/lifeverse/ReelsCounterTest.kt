package com.lifeverse.lifeverse

import org.junit.Assert.assertEquals
import org.junit.Test

class ReelsCounterTest {
    private val counter = ReelsCounter()

    @Test
    fun `opening shows one video, and each one further on adds one`() {
        assertEquals(1, counter.open(0))
        assertEquals(0, counter.scroll(0, 0, 100))
        assertEquals("halfway", 0, counter.scroll(0, 1, 5_000))
        assertEquals(1, counter.scroll(1, 1, 5_300))
        assertEquals("the same stop again", 0, counter.scroll(1, 1, 5_400))
        assertEquals(1, counter.scroll(2, 2, 9_000))
    }

    @Test
    fun `going back to an earlier video adds nothing`() {
        counter.open(0)
        counter.scroll(1, 1, 1_000)
        counter.scroll(2, 2, 2_000)
        assertEquals(0, counter.scroll(1, 1, 3_000))
        assertEquals(0, counter.scroll(2, 2, 4_000))
        assertEquals(1, counter.scroll(3, 3, 5_000))
    }

    @Test
    fun `closing the comments is not a new video, but coming back later is`() {
        counter.open(0)
        counter.scroll(1, 1, 1_000)
        counter.leave(2_000)
        assertEquals(0, counter.open(30_000))
        assertEquals(0, counter.scroll(1, 1, 31_000))
        counter.leave(40_000)
        assertEquals(1, counter.open(100_000))
        assertEquals("a new list starts again", 0, counter.scroll(0, 0, 100_100))
        assertEquals(1, counter.scroll(1, 1, 105_000))
    }

    @Test
    fun `coming back after it was closed is a new video at once`() {
        counter.open(0)
        counter.scroll(1, 1, 1_000)
        counter.leave(2_000)
        counter.close()
        assertEquals(1, counter.open(3_000))
    }

    @Test
    fun `without positions, one swipe is one video however many events it sends`() {
        counter.open(0)
        assertEquals(1, counter.scroll(-1, -1, 5_000))
        assertEquals(0, counter.scroll(-1, -1, 5_100))
        assertEquals(0, counter.scroll(-1, -1, 5_200))
        assertEquals(1, counter.scroll(-1, -1, 9_000))
    }
}
