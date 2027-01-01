package com.lifeverse.lifeverse

import android.content.Context
import android.graphics.Color

/** How the planet next to the number feels. It only gets sleepy, it never blames anyone. */
enum class Mood {
    FRESH, CALM, TIRED, ASLEEP;

    companion object {
        // Without a limit of the user's own.
        private const val USUAL = 60

        fun of(watched: Int, allowed: Int?): Mood {
            val share = watched.toFloat() / (allowed ?: USUAL).coerceAtLeast(1)
            return when {
                share < 0.4f -> FRESH
                share < 0.75f -> CALM
                share < 1f -> TIRED
                else -> ASLEEP
            }
        }
    }
}

enum class CounterSize(val key: String, val dp: Int) { S("s", 32), M("m", 40), L("l", 52) }

/** The same colours as in `client/src/reels/counter.js`. */
enum class CounterColor(val key: String, val back: Int, val front: Int) {
    NIGHT("night", Color.rgb(20, 31, 74), Color.WHITE),
    STAR("star", Color.rgb(245, 208, 115), Color.rgb(20, 31, 74)),
    ROSE("rose", Color.rgb(255, 196, 211), Color.rgb(74, 16, 40)),
    MINT("mint", Color.rgb(184, 245, 226), Color.rgb(8, 60, 48)),
    PAPER("paper", Color.rgb(247, 243, 230), Color.rgb(20, 31, 74)),
}

/** How the user wants the counter above the videos. Kept on this phone. */
class CounterChoice(context: Context) {
    private companion object {
        const val SHOWN = "counterShown"
        const val PLANET = "counterPlanet"
        const val SIZE = "counterSize"
        const val COLOR = "counterColor"
        const val SOLID = "counterSolid"
        const val X = "counterX"
        const val Y = "counterY"
        const val HIDDEN_ON = "counterHiddenOn"
        const val MIDDLE = 0.5f
        const val NEAR_TOP = 0.05f
    }

    private val saved = context.getSharedPreferences("reels", Context.MODE_PRIVATE)

    val isShown get() = saved.getBoolean(SHOWN, true)
    val hasPlanet get() = saved.getBoolean(PLANET, true)
    val size
        get() = CounterSize.entries.find { it.key == saved.getString(SIZE, null) } ?: CounterSize.M
    val color
        get() = CounterColor.entries.find { it.key == saved.getString(COLOR, null) }
            ?: CounterColor.NIGHT

    /** In percent. Below the smallest value the number could not be read. */
    val solid get() = saved.getInt(SOLID, 100).coerceIn(40, 100)

    /** Where it is, as shares of the free space, so that it also fits after turning the phone. */
    val x get() = saved.getFloat(X, MIDDLE)
    val y get() = saved.getFloat(Y, NEAR_TOP)

    fun move(x: Float, y: Float) = saved.edit().putFloat(X, x).putFloat(Y, y).apply()

    fun isHiddenOn(day: String) = saved.getString(HIDDEN_ON, null) == day
    fun hideOn(day: String) = saved.edit().putString(HIDDEN_ON, day).apply()

    /** Changes only what is named. */
    fun set(changes: Map<String, Any?>) {
        val edit = saved.edit()
        (changes["shown"] as? Boolean)?.let { edit.putBoolean(SHOWN, it) }
        (changes["planet"] as? Boolean)?.let { edit.putBoolean(PLANET, it) }
        (changes["size"] as? String)?.let { edit.putString(SIZE, it) }
        (changes["color"] as? String)?.let { edit.putString(COLOR, it) }
        (changes["solid"] as? Int)?.let { edit.putInt(SOLID, it) }
        if (changes["hiddenToday"] == false) edit.remove(HIDDEN_ON)
        if (changes["moved"] == false) edit.remove(X).remove(Y)
        edit.apply()
    }

    fun describe(day: String): Map<String, Any> = mapOf(
        "shown" to isShown,
        "planet" to hasPlanet,
        "size" to size.key,
        "color" to color.key,
        "solid" to solid,
        "hiddenToday" to isHiddenOn(day),
        "moved" to (saved.contains(X) || saved.contains(Y)),
    )
}
