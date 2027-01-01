package com.lifeverse.lifeverse

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import org.json.JSONObject

/**
 * The apps whose short-video viewer can be recognised, by the names of the viewer's parts.
 * These names are not documented and can change with any update of the app.
 */
enum class ReelsApp(val packageName: String, private val parts: List<String>) {
    INSTAGRAM("com.instagram.android", listOf("clips_viewer_view_pager")),
    YOUTUBE(
        "com.google.android.youtube",
        listOf("reel_recycler", "reel_watch_fragment_root", "reel_player_page_container"),
    );

    val viewerIds get() = parts.map { "$packageName:id/$it" }
    val key get() = name.lowercase(Locale.US)
}

/**
 * The user's choices and the totals of each day. They stay on this phone.
 *
 * Only numbers are kept: never what was watched or what was on the screen. Used on the main thread.
 */
class ReelsLog private constructor(context: Context) {
    companion object {
        private const val AGREED = "agreed"
        private const val BLOCKING = "blocking"
        private const val LIMIT = "limitMinutes"
        private const val DAYS = "days"
        private const val DEFAULT_LIMIT = 15
        private const val DAYS_KEPT = 30
        private const val UNSAVED_MS = 10_000
        private var instance: ReelsLog? = null

        /** The service and the screen must see the same numbers. */
        fun of(context: Context) =
            instance ?: ReelsLog(context.applicationContext).also { instance = it }
    }

    private val saved = context.getSharedPreferences("reels", Context.MODE_PRIVATE)
    private var days = JSONObject(saved.getString(DAYS, null) ?: "{}")
    private var unsavedMs = 0L

    /** Without this nothing is looked at, even if the service is on in the phone's settings. */
    var agreed: Boolean
        get() = saved.getBoolean(AGREED, false)
        set(value) = saved.edit().putBoolean(AGREED, value).apply()

    val blocking get() = saved.getBoolean(BLOCKING, false)
    val limitMinutes get() = saved.getInt(LIMIT, DEFAULT_LIMIT)

    /** A limit of 0 minutes means always closed. */
    val isClosed get() = blocking && watchedTodayMs() >= limitMinutes * 60_000L

    fun setBlocking(on: Boolean, minutes: Int) {
        saved.edit().putBoolean(BLOCKING, on).putInt(LIMIT, minutes).apply()
    }

    fun add(app: ReelsApp, reels: Int = 0, ms: Long = 0) {
        if (reels == 0 && ms == 0L) return
        val day = childOf(days, today())
        val total = childOf(day, app.key)
        total.put("reels", total.optInt("reels") + reels)
        total.put("ms", total.optLong("ms") + ms)
        unsavedMs += ms
        if (reels > 0 || unsavedMs >= UNSAVED_MS) save()
    }

    fun save() {
        unsavedMs = 0
        days.keys().asSequence().toList().sortedDescending().drop(DAYS_KEPT).forEach(days::remove)
        saved.edit().putString(DAYS, days.toString()).apply()
    }

    fun deleteHistory() {
        days = JSONObject()
        save()
    }

    /** For the screen, which only shows it. */
    fun describe() = mapOf(
        "agreed" to agreed,
        "blocking" to blocking,
        "limitMinutes" to limitMinutes,
        "today" to today(),
        "days" to days.toString(),
    )

    private fun watchedTodayMs(): Long {
        val day = days.optJSONObject(today()) ?: return 0
        return ReelsApp.entries.sumOf { day.optJSONObject(it.key)?.optLong("ms") ?: 0L }
    }

    private fun today() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun childOf(parent: JSONObject, key: String) =
        parent.optJSONObject(key) ?: JSONObject().also { parent.put(key, it) }
}
