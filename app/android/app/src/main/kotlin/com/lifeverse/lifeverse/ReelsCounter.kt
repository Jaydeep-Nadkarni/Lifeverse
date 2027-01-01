package com.lifeverse.lifeverse

/**
 * Estimates how many short videos were watched in one app, from how its viewer scrolls.
 *
 * Every time the viewer stops at a video further on than before, that is one more. Going back to
 * an earlier video is not. Times are in milliseconds of a clock that never jumps.
 */
class ReelsCounter {
    private companion object {
        const val UNKNOWN = -1
        // Closing the comments or a message returns to the same video.
        const val SAME_VISIT_MS = 60_000L
        // One swipe sends many scroll events.
        const val BETWEEN_SWIPES_MS = 600L
    }

    private var furthest = UNKNOWN
    private var leftAt: Long? = null
    private var scrolledAt: Long? = null

    /** The viewer came on screen. Returns how many videos that adds. */
    fun open(now: Long): Int {
        val isSameVisit = leftAt?.let { now - it < SAME_VISIT_MS } ?: false
        if (isSameVisit) return 0
        furthest = UNKNOWN
        scrolledAt = null
        return 1
    }

    fun leave(now: Long) {
        leftAt = now
    }

    /** It was closed. Coming back is a new visit, not the same video again. */
    fun close() {
        leftAt = null
    }

    /** `first` and `last` are the positions of the videos in view, or negative when not told. */
    fun scroll(first: Int, last: Int, now: Long): Int {
        if (first < 0 || last < 0) return swipeWithoutPosition(now)
        val isBetweenTwo = first != last
        if (isBetweenTwo || last <= furthest) return 0
        // The first position only says where the viewer opened.
        val isStart = furthest == UNKNOWN && last == 0
        furthest = last
        return if (isStart) 0 else 1
    }

    private fun swipeWithoutPosition(now: Long): Int {
        val isNewSwipe = scrolledAt?.let { now - it >= BETWEEN_SWIPES_MS } ?: true
        scrolledAt = now
        return if (isNewSwipe) 1 else 0
    }
}
