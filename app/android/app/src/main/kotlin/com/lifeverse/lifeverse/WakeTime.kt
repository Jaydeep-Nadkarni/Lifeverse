package com.lifeverse.lifeverse

import android.app.Activity
import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import java.util.Calendar

/** Finds the end of the night in the moments at which the phone was used. */
object Night {
    private const val SHORTEST_MS = 3 * 60 * 60_000L

    // A pause that begins later is a busy morning, not a night.
    private const val ASLEEP_WITHIN_MS = 4 * 60 * 60_000L

    /** The end of the longest pause that ended after `earliest`, or null without a long one. */
    fun end(used: List<Long>, earliest: Long): Long? = used.sorted().zipWithNext()
        .filter { (before, after) ->
            after >= earliest &&
                before <= earliest + ASLEEP_WITHIN_MS &&
                after - before >= SHORTEST_MS
        }
        .maxByOrNull { (before, after) -> after - before }
        ?.second
}

/**
 * Guesses when the user got up: when the phone was first used after its longest pause of the night.
 *
 * It needs "Usage access", which only the user can give, in the phone's settings. It reads only
 * when something was opened, not what, and the user decides whether the time is right.
 */
class WakeTime(private val activity: Activity) {
    private companion object {
        const val EVENING_HOUR = 18
        const val MORNING_HOUR = 3 // As on the server: before this, it is still night.
    }

    fun answer(action: String): Map<String, Any?> {
        if (action == "allow") openSettings()
        val allowed = isAllowed()
        return mapOf("allowed" to allowed, "minutes" to if (allowed) readMinutes() else null)
    }

    private fun isAllowed(): Boolean {
        val checks = activity.getSystemService(AppOpsManager::class.java)
        val name = AppOpsManager.OPSTR_GET_USAGE_STATS
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            checks.unsafeCheckOpNoThrow(name, Process.myUid(), activity.packageName)
        } else {
            @Suppress("DEPRECATION")
            checks.checkOpNoThrow(name, Process.myUid(), activity.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun readMinutes(): Int? {
        fun at(hour: Int, day: Int) = Calendar.getInstance().apply {
            add(Calendar.DATE, day)
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
        }.timeInMillis
        val events = activity.getSystemService(UsageStatsManager::class.java)
            .queryEvents(at(EVENING_HOUR, -1), System.currentTimeMillis())
        val used = mutableListOf<Long>()
        val event = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType in use) used += event.timeStamp
        }
        val end = Night.end(used, at(MORNING_HOUR, 0)) ?: return null
        val time = Calendar.getInstance().apply { timeInMillis = end }
        return time[Calendar.HOUR_OF_DAY] * 60 + time[Calendar.MINUTE]
    }

    // An app came to the front or went away, or the phone was unlocked. A notification that lights
    // up the screen is none of these.
    @Suppress("DEPRECATION")
    private val use = setOf(
        UsageEvents.Event.MOVE_TO_FOREGROUND,
        UsageEvents.Event.MOVE_TO_BACKGROUND,
        18, // KEYGUARD_HIDDEN, since Android 9.
    )

    private fun openSettings() {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        try {
            // Some phones can open the switch of this app directly.
            activity.startActivity(
                Intent(intent).setData(Uri.fromParts("package", activity.packageName, null)),
            )
        } catch (_: ActivityNotFoundException) {
            activity.startActivity(intent)
        }
    }
}
