package com.lifeverse.lifeverse

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.TextView

/**
 * Notices when Instagram Reels or YouTube Shorts are on screen, counts them, and leaves them when
 * the user's own limit is reached.
 *
 * The user switches it on in the phone's settings, after agreeing in the app. It looks only for the
 * names of the viewer's parts. It reads no text, and sends nothing anywhere.
 */
class ReelsService : AccessibilityService() {
    companion object {
        private const val FIRST_LOOK_MS = 250L
        private const val LOOK_MS = 1_000L
        private const val AFTER_LEAVING_MS = 1_200L
        private const val MESSAGE_MS = 3_500L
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
    private val power by lazy { getSystemService(PowerManager::class.java) }
    private val windowManager by lazy { getSystemService(WindowManager::class.java) }

    private var watching: ReelsApp? = null
    private var lookedAt = 0L
    private var willLook = false
    private var timesLeft = 0
    private var message: TextView? = null

    private val look = Runnable {
        willLook = false
        look()
    }

    private val hide = Runnable(::hideMessage)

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
        val open = if (log.agreed) openViewer() else null
        val now = SystemClock.elapsedRealtime()
        if (open != null && log.isClosed) {
            stopWatching(now)
            leaveViewer()
            return
        }
        timesLeft = 0
        if (open != watching) {
            stopWatching(now)
            if (open != null) log.add(open, reels = counters.getValue(open).open(now))
            watching = open
        } else if (open != null) {
            log.add(open, ms = now - lookedAt)
        }
        lookedAt = now
        if (open != null) lookIn(LOOK_MS)
    }

    private fun stopWatching(now: Long) {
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
        log.add(app, reels = counters.getValue(app).scroll(event.fromIndex, event.toIndex, now))
    }

    /** Goes back, as the user would. If the viewer is still there, goes to the home screen. */
    private fun leaveViewer() {
        performGlobalAction(if (timesLeft < 2) GLOBAL_ACTION_BACK else GLOBAL_ACTION_HOME)
        timesLeft++
        showMessage()
        lookIn(AFTER_LEAVING_MS)
    }

    /** A notification or toast could be switched off, and then the app would seem to be broken. */
    private fun showMessage() {
        handler.removeCallbacks(hide)
        handler.postDelayed(hide, MESSAGE_MS)
        if (message != null) return
        val density = resources.displayMetrics.density
        val view = TextView(this).apply {
            setText(if (log.limitMinutes == 0) R.string.reels_closed else R.string.reels_time_is_up)
            setTextColor(Color.WHITE)
            textSize = 16f
            val padding = (16 * density).toInt()
            setPadding(padding, padding, padding, padding)
            background = GradientDrawable().apply {
                setColor(Color.rgb(20, 31, 74))
                cornerRadius = 16 * density
            }
        }
        val place = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.BOTTOM
            y = (96 * density).toInt()
        }
        windowManager.addView(view, place)
        message = view
    }

    private fun hideMessage() {
        message?.let(windowManager::removeView)
        message = null
    }

    override fun onInterrupt() = Unit

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        stopWatching(SystemClock.elapsedRealtime())
        hideMessage()
        running = null
        super.onDestroy()
    }
}
