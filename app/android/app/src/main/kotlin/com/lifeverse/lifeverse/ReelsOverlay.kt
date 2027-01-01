package com.lifeverse.lifeverse

import android.accessibilityservice.AccessibilityService
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

/** What LIFEVERSE shows above Instagram and YouTube: the count, and why they were closed. */
class ReelsOverlay(private val service: AccessibilityService) {
    private companion object {
        const val CARD_MS = 9_000L
        val NIGHT = Color.rgb(20, 31, 74)
        val STAR = Color.rgb(246, 211, 107)
    }

    private val windows = service.getSystemService(WindowManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val density = service.resources.displayMetrics.density
    private var counter: TextView? = null
    private var card: View? = null
    private val hideCard = Runnable(::closeCard)

    private fun dp(size: Int) = (size * density).toInt()

    private fun rounded(color: Int, radius: Int) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radius * density
    }

    private fun text(size: Float, color: Int, bold: Boolean = false) = TextView(service).apply {
        textSize = size
        setTextColor(color)
        if (bold) typeface = Typeface.DEFAULT_BOLD
    }

    private fun place(edge: Int, distance: Int, flags: Int, width: Int) = WindowManager.LayoutParams(
        width,
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or flags,
        PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = edge or Gravity.CENTER_HORIZONTAL
        y = dp(distance)
    }

    /** `allowed` is null without a limit. Touches go through to the video. */
    fun count(watched: Int, allowed: Int?) {
        val view = counter ?: text(15f, Color.WHITE, bold = true).also {
            it.setPadding(dp(14), dp(6), dp(14), dp(6))
            val flags = WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
            windows.addView(it, place(Gravity.TOP, 52, flags, WindowManager.LayoutParams.WRAP_CONTENT))
            counter = it
        }
        val isLast = allowed != null && watched >= allowed
        view.background = rounded(if (isLast) STAR else NIGHT, 20)
        view.setTextColor(if (isLast) NIGHT else Color.WHITE)
        view.text = if (allowed == null) "$watched" else "$watched / $allowed"
        view.contentDescription = service.getString(R.string.reels_count, watched)
    }

    fun hideCount() {
        counter?.let(windows::removeView)
        counter = null
    }

    /** A notification or toast could be switched off, and then the app would seem to be broken. */
    fun explain(message: String, onMore: () -> Unit) {
        handler.removeCallbacks(hideCard)
        handler.postDelayed(hideCard, CARD_MS)
        if (card != null) return
        fun button(label: Int, color: Int, background: Int, action: () -> Unit) =
            text(15f, color, bold = true).apply {
                setText(label)
                gravity = Gravity.CENTER
                setPadding(dp(18), dp(12), dp(18), dp(12))
                this.background = rounded(background, 14)
                setOnClickListener {
                    closeCard()
                    action()
                }
            }
        val buttons = LinearLayout(service).apply {
            val gap = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            addView(button(R.string.reels_ok, NIGHT, STAR) {}, gap)
            addView(
                button(R.string.reels_more, Color.WHITE, Color.rgb(44, 60, 120), onMore),
                LinearLayout.LayoutParams(gap).apply { marginStart = dp(10) },
            )
        }
        val view = LinearLayout(service).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(18), dp(18), dp(18))
            background = rounded(NIGHT, 20)
            addView(text(16f, Color.WHITE).apply { text = message })
            addView(
                buttons,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(14) },
            )
        }
        val width = minOf(service.resources.displayMetrics.widthPixels - dp(32), dp(420))
        windows.addView(view, place(Gravity.BOTTOM, 96, 0, width))
        card = view
    }

    private fun closeCard() {
        handler.removeCallbacks(hideCard)
        card?.let(windows::removeView)
        card = null
    }

    fun close() {
        hideCount()
        closeCard()
    }
}
