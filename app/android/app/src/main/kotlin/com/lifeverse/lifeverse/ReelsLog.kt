package com.lifeverse.lifeverse

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Calendar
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
        private const val PER_DAY = "perDay"
        private const val LATER_ON = "laterOn"
        private const val LATER_PER_DAY = "laterPerDay"
        private const val LATER_FROM = "laterFrom"
        private const val BOUGHT = "bought"
        private const val BOUGHT_ON = "boughtOn"

        // The limit was in minutes once. 0 already meant that they are always closed.
        private const val OLD_LIMIT = "limitMinutes"
        private const val DAYS = "days"
        private const val DEFAULT_PER_DAY = 20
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

    private val limit: ReelsLimit
        get() {
            val usual = if (saved.getInt(OLD_LIMIT, 1) == 0) 0 else DEFAULT_PER_DAY
            val later = saved.getString(LATER_FROM, null)?.let {
                ReelsChoice(saved.getBoolean(LATER_ON, false), saved.getInt(LATER_PER_DAY, usual))
            }
            val choice = ReelsChoice(
                saved.getBoolean(BLOCKING, false),
                saved.getInt(PER_DAY, usual),
            )
            return ReelsLimit(choice, later, saved.getString(LATER_FROM, "")!!).on(today())
        }

    val watchedToday: Int
        get() {
            val day = days.optJSONObject(today()) ?: return 0
            return ReelsApp.entries.sumOf { day.optJSONObject(it.key)?.optInt("reels") ?: 0 }
        }

    /** More videos for today, paid with coins. The server keeps the account. */
    private val bought
        get() = if (saved.getString(BOUGHT_ON, null) == today()) saved.getInt(BOUGHT, 0) else 0

    /** How many are allowed today, or null without a limit. */
    val allowedToday get() = limit.choice.run { if (on) perDay + bought else null }

    fun hasRoomFor(more: Int) = limit.allows(more, watchedToday, bought)

    fun setLimit(wanted: ReelsChoice) {
        val tomorrow = Calendar.getInstance().apply { add(Calendar.DATE, 1) }.time
        val next = limit.choose(wanted, watchedToday, bought, today(), dayOf(tomorrow))
        val edit = saved.edit()
            .putBoolean(BLOCKING, next.choice.on)
            .putInt(PER_DAY, next.choice.perDay)
            .remove(OLD_LIMIT)
        if (next.later == null) {
            edit.remove(LATER_FROM)
        } else {
            edit.putBoolean(LATER_ON, next.later.on)
                .putInt(LATER_PER_DAY, next.later.perDay)
                .putString(LATER_FROM, next.laterFrom)
        }
        edit.apply()
    }

    fun setBought(day: String, reels: Int) {
        saved.edit().putString(BOUGHT_ON, day).putInt(BOUGHT, reels).apply()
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

    val counter = CounterChoice(context)
    val isCounterShown get() = counter.isShown && !counter.isHiddenOn(today())
    fun hideCounterToday() = counter.hideOn(today())

    /** For the screen, which only shows it. */
    fun describe(): Map<String, Any?> {
        val now = limit
        return mapOf(
            "counter" to counter.describe(today()),
            "mood" to Mood.of(watchedToday, allowedToday).name.lowercase(),
            "agreed" to agreed,
            "blocking" to now.choice.on,
            "perDay" to now.choice.perDay,
            "later" to now.later?.let { mapOf("on" to it.on, "perDay" to it.perDay) },
            "bought" to bought,
            "today" to today(),
            "days" to days.toString(),
        )
    }

    private fun today() = dayOf(Date())
    private fun dayOf(date: Date) = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(date)

    private fun childOf(parent: JSONObject, key: String) =
        parent.optJSONObject(key) ?: JSONObject().also { parent.put(key, it) }
}
