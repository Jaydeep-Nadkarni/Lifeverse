package com.lifeverse.lifeverse

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.view.View

/** The planet and the number watched today, in one pill. After a tap it also shows a cross. */
class CounterView(context: Context) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private val number = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD }
    private val box = RectF()

    private var text = ""
    private var mood = Mood.FRESH
    private var hasPlanet = true
    private var pillHeight = 0f
    private var back = Color.BLACK
    private var front = Color.WHITE

    var hasCross = false
        set(value) {
            if (field == value) return
            field = value
            requestLayout()
            invalidate()
        }

    /** The colours change places at the last video of the day. */
    fun show(watched: Int, mood: Mood, isLast: Boolean, choice: CounterChoice) {
        text = "$watched"
        this.mood = mood
        hasPlanet = choice.hasPlanet
        pillHeight = choice.size.dp * resources.displayMetrics.density
        back = if (isLast) choice.color.front else choice.color.back
        front = if (isLast) choice.color.back else choice.color.front
        number.textSize = pillHeight * 0.5f
        alpha = choice.solid / 100f
        contentDescription = resources.getString(R.string.reels_count, watched)
        requestLayout()
        invalidate()
    }

    private val side get() = pillHeight * 0.4f
    private val planetWidth get() = if (hasPlanet) pillHeight * 1.12f else side
    private val crossWidth get() = if (hasCross) pillHeight * 0.95f else side

    /** Whether this point, counted from the left edge, is on the cross. */
    fun isOnCross(x: Float) = hasCross && x > width - crossWidth

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val wanted = maxOf(planetWidth + number.measureText(text) + crossWidth, pillHeight)
        setMeasuredDimension(wanted.toInt(), pillHeight.toInt())
    }

    override fun onDraw(canvas: Canvas) {
        paint.style = Paint.Style.FILL
        paint.color = back
        box.set(0f, 0f, width.toFloat(), height.toFloat())
        canvas.drawRoundRect(box, height / 2f, height / 2f, paint)
        if (hasPlanet) drawPlanet(canvas)
        number.color = front
        val space = width - planetWidth - crossWidth
        val left = planetWidth + (space - number.measureText(text)) / 2
        canvas.drawText(text, left, height / 2f - (number.ascent() + number.descent()) / 2, number)
        if (hasCross) drawCross(canvas)
    }

    private fun line(color: Int, width: Float) {
        paint.style = Paint.Style.STROKE
        paint.color = color
        paint.strokeWidth = width
    }

    private fun drawCross(canvas: Canvas) {
        val x = width - crossWidth * 0.52f
        val y = height / 2f
        val arm = height * 0.13f
        line(front, height * 0.06f)
        canvas.drawLine(x - arm, y - arm, x + arm, y + arm, paint)
        canvas.drawLine(x - arm, y + arm, x + arm, y - arm, paint)
    }

    /** The planet of the app's sign, with a face. `client/src/reels/Planet.jsx` draws the same. */
    private fun drawPlanet(canvas: Canvas) {
        canvas.save()
        // Drawn in a square of 100.
        val scale = height / 100f
        canvas.translate(height * 0.1f, 0f)
        canvas.scale(scale, scale)
        val isPale = mood == Mood.ASLEEP
        val ring = if (isPale) Color.rgb(178, 160, 120) else Color.rgb(219, 168, 74)
        canvas.save()
        canvas.rotate(-18f, 50f, 50f)
        box.set(10f, 38f, 90f, 66f)
        line(ring, 6f)
        canvas.drawArc(box, 180f, 180f, false, paint)
        canvas.restore()
        paint.style = Paint.Style.FILL
        paint.color = if (isPale) Color.rgb(176, 138, 160) else Color.rgb(241, 113, 148)
        canvas.drawCircle(50f, 48f, 29f, paint)
        canvas.save()
        canvas.rotate(-18f, 50f, 50f)
        line(ring, 6f)
        canvas.drawArc(box, 0f, 180f, false, paint)
        canvas.restore()
        drawFace(canvas)
        canvas.restore()
    }

    private fun drawFace(canvas: Canvas) {
        val ink = Color.rgb(46, 14, 40)
        for (x in listOf(40f, 60f)) {
            when (mood) {
                Mood.FRESH, Mood.CALM -> {
                    paint.style = Paint.Style.FILL
                    paint.color = ink
                    canvas.drawCircle(x, 41f, if (mood == Mood.FRESH) 5.5f else 4.5f, paint)
                }
                Mood.TIRED -> {
                    line(ink, 4f)
                    canvas.drawLine(x - 5, 41f, x + 5, 41f, paint)
                }
                Mood.ASLEEP -> {
                    line(ink, 4f)
                    box.set(x - 5, 36f, x + 5, 45f)
                    canvas.drawArc(box, 0f, 180f, false, paint)
                }
            }
        }
        line(ink, 3.5f)
        when (mood) {
            Mood.FRESH -> {
                box.set(42f, 43f, 58f, 57f)
                canvas.drawArc(box, 10f, 160f, false, paint)
            }
            Mood.CALM -> {
                box.set(44f, 47f, 56f, 55f)
                canvas.drawArc(box, 20f, 140f, false, paint)
            }
            Mood.TIRED -> canvas.drawLine(45f, 53f, 55f, 53f, paint)
            Mood.ASLEEP -> {
                paint.style = Paint.Style.FILL
                canvas.drawCircle(50f, 53f, 3.2f, paint)
            }
        }
    }
}
