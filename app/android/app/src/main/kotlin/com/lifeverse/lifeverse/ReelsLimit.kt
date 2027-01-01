package com.lifeverse.lifeverse

/** Whether Reels and Shorts close by themselves, and after how many a day. 0 is always closed. */
data class ReelsChoice(val on: Boolean, val perDay: Int) {
    fun isEasierThan(other: ReelsChoice) = other.on && (!on || perDay > other.perDay)
}

/**
 * The user's limit. Once today's number is reached, an easier one counts from the next day, so
 * that it cannot be moved in the weak moment. Days are written like 2027-01-04.
 */
data class ReelsLimit(
    val choice: ReelsChoice,
    val later: ReelsChoice? = null,
    val laterFrom: String = "",
) {
    /** How things stand on that day, with what was waiting for it. */
    fun on(day: String) = if (later != null && day >= laterFrom) ReelsLimit(later) else this

    fun choose(
        wanted: ReelsChoice,
        watched: Int,
        bought: Int,
        today: String,
        tomorrow: String,
    ): ReelsLimit {
        val now = on(today)
        val isReached = watched >= now.choice.perDay + bought
        if (!wanted.isEasierThan(now.choice) || !isReached) return ReelsLimit(wanted)
        return ReelsLimit(now.choice, wanted, tomorrow)
    }

    /** Whether there is room for this many more. The last one can be watched to its end. */
    fun allows(more: Int, watched: Int, bought: Int) =
        !choice.on || more == 0 || watched + more <= choice.perDay + bought
}
