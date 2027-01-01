package com.lifeverse.lifeverse

import android.accessibilityservice.AccessibilityService
import android.annotation.SuppressLint
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.hypot

/** What LIFEVERSE shows above Instagram and YouTube: the count, and why they were closed. */
class ReelsOverlay(
    private val service: AccessibilityService,
    private val choice: CounterChoice,
    private val onClose: () -> Unit,
) {
    private companion object {
        const val CARD_MS = 9_000L
        const val CROSS_MS = 4_000L
        const val BIN_DP = 64
        val NIGHT = Color.rgb(20, 31, 74)
        val STAR = Color.rgb(246, 211, 107)
        val ROSE = Color.rgb(255, 176, 176)
    }

    private val windows = service.getSystemService(WindowManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val density = service.resources.displayMetrics.density
    private var counter: CounterView? = null
    private var bin: TextView? = null
    private var card: View? = null
    private val hideCard = Runnable(::closeCard)
    private val hideCross = Runnable { counter?.hasCross = false }

    /** The finger is on the counter. */
    var isHeld = false
        private set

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

    /** How many were watched today. The user can drag it, and tap it to close it. */
    fun count(watched: Int, allowed: Int?, isLast: Boolean) {
        val view = counter ?: CounterView(service).also {
            it.setOnTouchListener(Drag(it))
            windows.addView(it, free())
            counter = it
        }
        view.show(watched, Mood.of(watched, allowed), isLast, choice)
        if (!isHeld) moveTo(view, choice.x, choice.y)
    }

    private fun free() = place(Gravity.TOP, 0, 0, WindowManager.LayoutParams.WRAP_CONTENT)
        .apply { gravity = Gravity.TOP or Gravity.LEFT }

    /** The space that the counter can move in, in pixels. */
    private fun room(view: CounterView): Pair<Int, Int> {
        view.measure(View.MeasureSpec.UNSPECIFIED, View.MeasureSpec.UNSPECIFIED)
        val (width, height) = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val screen = windows.currentWindowMetrics
            val bars = screen.windowInsets
                .getInsetsIgnoringVisibility(WindowInsets.Type.systemBars())
            screen.bounds.width() - bars.left - bars.right to
                screen.bounds.height() - bars.top - bars.bottom
        } else {
            service.resources.displayMetrics.run { widthPixels to heightPixels }
        }
        return maxOf(width - view.measuredWidth, 1) to maxOf(height - view.measuredHeight, 1)
    }

    private fun moveTo(view: CounterView, x: Float, y: Float) {
        val (width, height) = room(view)
        val params = view.layoutParams as WindowManager.LayoutParams
        val left = (x.coerceIn(0f, 1f) * width).toInt()
        val top = (y.coerceIn(0f, 1f) * height).toInt()
        if (params.x == left && params.y == top) return
        params.x = left
        params.y = top
        windows.updateViewLayout(view, params)
    }

    /** Moves the counter with the finger. Let go above the cross at the bottom, it closes. */
    private inner class Drag(private val view: CounterView) : View.OnTouchListener {
        private val slop = ViewConfiguration.get(service).scaledTouchSlop
        private var fromX = 0f
        private var fromY = 0f
        private var startX = 0
        private var startY = 0
        private var isMoving = false

        @SuppressLint("ClickableViewAccessibility")
        override fun onTouch(touched: View, event: MotionEvent): Boolean {
            val params = view.layoutParams as WindowManager.LayoutParams
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    isHeld = true
                    isMoving = false
                    fromX = event.rawX
                    fromY = event.rawY
                    startX = params.x
                    startY = params.y
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - fromX
                    val dy = event.rawY - fromY
                    if (!isMoving && hypot(dx, dy) < slop) return true
                    if (!isMoving) showBin()
                    isMoving = true
                    val (width, height) = room(view)
                    moveTo(view, (startX + dx) / width, (startY + dy) / height)
                    lightBin(isOverBin(event))
                }
                MotionEvent.ACTION_UP -> {
                    isHeld = false
                    val isOver = isMoving && isOverBin(event)
                    hideBin()
                    when {
                        isOver || (!isMoving && view.isOnCross(event.x)) -> onClose()
                        isMoving -> room(view).let { (width, height) ->
                            choice.move(params.x.toFloat() / width, params.y.toFloat() / height)
                        }
                        else -> offerCross()
                    }
                }
                MotionEvent.ACTION_CANCEL -> {
                    isHeld = false
                    hideBin()
                }
            }
            return true
        }
    }

    private fun offerCross() {
        handler.removeCallbacks(hideCross)
        counter?.hasCross = true
        handler.postDelayed(hideCross, CROSS_MS)
    }

    private fun showBin() {
        if (bin != null) return
        val view = text(26f, Color.WHITE, bold = true).apply {
            text = "✕"
            gravity = Gravity.CENTER
            background = rounded(NIGHT, BIN_DP)
        }
        val flags = WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
        windows.addView(
            view,
            place(Gravity.BOTTOM, 48, flags, dp(BIN_DP)).apply { height = dp(BIN_DP) },
        )
        bin = view
    }

    private fun isOverBin(event: MotionEvent): Boolean {
        val view = bin ?: return false
        val corner = IntArray(2).also(view::getLocationOnScreen)
        val x = event.rawX - corner[0] - view.width / 2
        val y = event.rawY - corner[1] - view.height / 2
        return view.width > 0 && hypot(x, y) < dp(BIN_DP)
    }

    private fun lightBin(isOver: Boolean) {
        val view = bin ?: return
        if (view.isSelected == isOver) return
        view.isSelected = isOver
        view.background = rounded(if (isOver) ROSE else NIGHT, BIN_DP)
        view.setTextColor(if (isOver) NIGHT else Color.WHITE)
        if (isOver) view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
    }

    private fun hideBin() {
        bin?.let(windows::removeView)
        bin = null
    }

    fun hideCount() {
        handler.removeCallbacks(hideCross)
        hideBin()
        isHeld = false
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
