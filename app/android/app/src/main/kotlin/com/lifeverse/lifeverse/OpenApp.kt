package com.lifeverse.lifeverse

import android.app.PendingIntent
import android.content.Context
import android.content.Intent

/** Opens LIFEVERSE on one of its pages, such as /reels. */
object OpenApp {
    private const val PATH = "openPath"

    fun intent(context: Context, path: String): Intent =
        context.packageManager.getLaunchIntentForPackage(context.packageName)!!
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(PATH, path)

    fun pending(context: Context, path: String): PendingIntent = PendingIntent.getActivity(
        context,
        // Otherwise Android would take two of them for the same one.
        path.hashCode(),
        intent(context, path),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    /** The page to open, once. Null when the app is reopened from the recent apps. */
    fun takePath(intent: Intent): String? {
        val path = intent.getStringExtra(PATH)
        intent.removeExtra(PATH)
        val isOld = intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        return path?.takeIf { !isOld && it.startsWith("/") }
    }
}
