package com.lifeverse.lifeverse

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast

/**
 * Notices when Instagram Reels or YouTube Shorts are on screen, counts them, and leaves them when
 * the user's own number for the day is reached.
 *
 * The user switches it on in the phone's settings, after agreeing in the app. It looks only for the
 * names of the viewer's parts. It reads no text, and sends nothing anywhere.
 */
class ReelsService : AccessibilityService() {
    companion object {
        private const val FIRST_LOOK_MS = 250L
        private const val LOOK_MS = 1_000L
        private const val AFTER_LEAVING_MS = 1_200L
        private var running: ReelsService? = null

        fun isOn(context: Context): Boolean {
            val name = ComponentName(context, ReelsService::class.java)
            return Settings.Secure
                .getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
                .orEmpty()
                .split(':')
                .any { ComponentName.unflattenFromString(it) == name }
        }

        fun turnOff() {
            running?.disableSelf()
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val counters = ReelsApp.entries.associateWith { ReelsCounter() }
    private val log by lazy { ReelsLog.of(this) }
    private val overlay by lazy { ReelsOverlay(this, log.counter, ::closeCounter) }
    private val power by lazy { getSystemService(PowerManager::class.java) }

    private var watching: ReelsApp? = null
    private var lookedAt = 0L
    private var willLook = false
    private var timesLeft = 0

    private val look = Runnable {
        willLook = false
        look()
    }

    override fun onServiceConnected() {
        running = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        if (!log.agreed) return
        if (event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) onScrolled(event)
        if (!willLook) lookIn(FIRST_LOOK_MS)
    }

    private fun lookIn(ms: Long) {
        willLook = true
        handler.postDelayed(look, ms)
    }

    /** Runs once a second while a viewer is open, and otherwise only after something changed. */
    private fun look() {
        // Otherwise the counter could go away under the finger.
        if (overlay.isHeld) return lookIn(LOOK_MS)
        val open = if (log.agreed) openViewer() else null
        val now = SystemClock.elapsedRealtime()
        if (open != watching) {
            stopWatching(now)
            if (open != null && !countOrLeave(open, counters.getValue(open).open(now))) return
            watching = open
        } else if (open != null) {
            log.add(open, ms = now - lookedAt)
        }
        timesLeft = 0
        lookedAt = now
        if (open == null) return
        // Also after midnight, or when more was bought meanwhile.
        showCount()
        lookIn(LOOK_MS)
    }

    private fun showCount() {
        if (!log.isCounterShown) return overlay.hideCount()
        overlay.count(log.watchedToday, log.allowedToday, isLast = !log.hasRoomFor(1))
    }

    /** Only the counter goes away. Counting, and the user's own limit, go on. */
    private fun closeCounter() {
        log.hideCounterToday()
        overlay.hideCount()
        Toast.makeText(this, R.string.reels_counter_closed, Toast.LENGTH_LONG).show()
    }

    /** Counts what came on screen. If there is no room for it, leaves and returns false. */
    private fun countOrLeave(app: ReelsApp, more: Int): Boolean {
        if (log.hasRoomFor(more)) {
            log.add(app, reels = more)
            return true
        }
        stopWatching(SystemClock.elapsedRealtime())
        counters.getValue(app).close()
        leaveViewer()
        return false
    }

    private fun stopWatching(now: Long) {
        overlay.hideCount()
        val app = watching ?: return
        watching = null
        counters.getValue(app).leave(now)
        log.save()
    }

    private fun openViewer(): ReelsApp? {
        if (!power.isInteractive) return null
        val root = rootInActiveWindow ?: return null
        val app = ReelsApp.entries.find { it.packageName == root.packageName?.toString() }
        return app?.takeIf {
            app.viewerIds.any { id ->
                root.findAccessibilityNodeInfosByViewId(id).any(AccessibilityNodeInfo::isVisibleToUser)
            }
        }
    }

    private fun onScrolled(event: AccessibilityEvent) {
        val app = watching ?: return
        val scrolled = event.source ?: return
        // Comments and captions scroll too. Some viewers scroll a part that has no name of its own.
        val name = scrolled.viewIdResourceName ?: scrolled.parent?.viewIdResourceName
        if (name !in app.viewerIds) return
        val now = SystemClock.elapsedRealtime()
        val more = counters.getValue(app).scroll(event.fromIndex, event.toIndex, now)
        if (more > 0 && countOrLeave(app, more)) showCount()
    }

    /** Goes back, as the user would. If the viewer is still there, goes to the home screen. */
    private fun leaveViewer() {
        performGlobalAction(if (timesLeft < 2) GLOBAL_ACTION_BACK else GLOBAL_ACTION_HOME)
        timesLeft++
        val allowed = log.allowedToday ?: 0
        val message = if (allowed == 0) {
            getString(R.string.reels_closed)
        } else {
            resources.getQuantityString(R.plurals.reels_number_reached, allowed, allowed)
        }
        overlay.explain(message) { startActivity(OpenApp.intent(this, "/reels")) }
        handler.removeCallbacks(look)
        lookIn(AFTER_LEAVING_MS)
    }

    override fun onInterrupt() = Unit

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        stopWatching(SystemClock.elapsedRealtime())
        overlay.close()
        running = null
        super.onDestroy()
    }
}
