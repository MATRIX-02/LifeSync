package com.lifesync.notifications

import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.widget.RemoteViews

/**
 * The card that stays all day. One habit at a time, and two buttons that say what
 * they do; a tap anywhere else opens the app.
 */
internal class DayCard(private val context: Context, all: List<Habit>, nextId: String?, private val time: String, private val note: String) {
	private val total = all.size
	private val done = all.count { it.done }
	private val next = all.find { it.id == nextId }
	private val said = if (next == null) "All $total done today" else "$done of $total done"
	private val doneLabel = if ((next?.target ?: 1) > 1) "Add one" else "Mark as done"

	fun open(press: (String) -> PendingIntent): RemoteViews {
		val views = RemoteViews(context.packageName, if (next == null) R.layout.day_finished else R.layout.day_open)
		views.setImageViewBitmap(R.id.day_picture, picture())
		views.setContentDescription(R.id.day_picture, if (next == null) "$said. $note" else "$said. Next: ${next.name}. $note")
		if (next != null) {
			views.setContentDescription(R.id.day_done, "$doneLabel: ${next.name}")
			views.setOnClickPendingIntent(R.id.day_done, press("day_done"))
			views.setContentDescription(R.id.day_later, "Skip ${next.name} for now")
			views.setOnClickPendingIntent(R.id.day_later, press("day_next"))
		}
		return views
	}

	fun folded(): RemoteViews {
		val views = RemoteViews(context.packageName, R.layout.day_folded)
		val out = Bitmap.createBitmap(900, 132, Bitmap.Config.ARGB_8888)
		val canvas = Canvas(out)
		canvas.drawRoundRect(RectF(0f, 0f, 900f, 132f), 34f, 34f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = NIGHT })
		var x = 34f
		if (next != null) {
			art(canvas, next, RectF(16f, 16f, 116f, 116f), 22f)
			x = 140f
		}
		canvas.drawText(fit(Type.display(context, 40f, Color.WHITE), next?.let { "Next: ${it.name}" } ?: said, 866f - x), x, 60f, last)
		canvas.drawText(fit(Type.medium(context, 32f, MIST), if (next != null) "$said. Pull down to mark it done" else note, 866f - x), x, 104f, last)
		views.setImageViewBitmap(R.id.day_picture, out)
		views.setContentDescription(R.id.day_picture, if (next != null) "Next: ${next.name}. $said" else said)
		return views
	}

	private fun picture(): Bitmap {
		// Nothing left to press: no room kept for it. Same heights as in the layouts.
		val h = if (next == null) 270 else 520
		val out = Bitmap.createBitmap(W, h, Bitmap.Config.ARGB_8888)
		val canvas = Canvas(out)
		canvas.drawRoundRect(RectF(0f, 0f, W.toFloat(), h.toFloat()), 56f, 56f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = NIGHT })

		canvas.drawText("Today", 46f, 80f, Type.medium(context, 38f, MIST))
		canvas.drawText("$done of $total done", W - 46f, 80f, Type.medium(context, 38f, Color.WHITE).apply { textAlign = Paint.Align.RIGHT })
		val gap = if (total > 20) 4f else 9f
		val wide = (W - 92f - gap * (total - 1)) / total
		for (i in 0 until total) {
			val left = 46f + i * (wide + gap)
			canvas.drawRoundRect(RectF(left, 106f, left + wide, 120f), 7f, 7f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (i < done) Color.WHITE else 0x40FFFFFF })
		}
		if (next == null) {
			canvas.drawText(fit(Type.display(context, 58f, Color.WHITE), said, W - 92f), 44f, 194f, last)
			canvas.drawText(fit(Type.medium(context, 36f, MIST), note, W - 92f), 46f, 240f, last)
			return out
		}

		art(canvas, next, RectF(44f, 154f, 220f, 330f), 34f)
		val x = 252f
		canvas.drawText(if (time.isEmpty()) "Next" else "Next, $time", x, 196f, Type.medium(context, 36f, MIST))
		canvas.drawText(fit(Type.display(context, 60f, Color.WHITE), next.name, W - 46f - x), x, 262f, last)
		canvas.drawText(fit(Type.medium(context, 36f, MIST), note, W - 46f - x), x, 316f, last)

		val yes = RectF(44f, 366f, 624f, 482f)
		canvas.drawRoundRect(yes, 58f, 58f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = next.color })
		val ink = Type.display(context, 42f, if (light(next.color)) NIGHT else Color.WHITE)
		val start = yes.centerX() - (ink.measureText(doneLabel) + 62f) / 2
		check(canvas, start + 20f, 422f, 19f, ink.color)
		canvas.drawText(doneLabel, start + 62f, 438f, ink)

		val no = RectF(650f, 366f, W - 44f, 482f)
		canvas.drawRoundRect(no, 58f, 58f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x26FFFFFF })
		canvas.drawText("Skip for now", no.centerX(), 437f, Type.medium(context, 40f, Color.WHITE).apply { textAlign = Paint.Align.CENTER })
		return out
	}

	/** The habit's own painting. */
	private fun art(canvas: Canvas, habit: Habit, box: RectF, round: Float) {
		val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { color = habit.color }
		Art.load(context, habit.day, "thumb")?.let { art ->
			paint.shader = BitmapShader(art, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
				setLocalMatrix(Matrix().apply { setRectToRect(RectF(0f, 0f, art.width.toFloat(), art.height.toFloat()), box, Matrix.ScaleToFit.FILL) })
			}
		}
		canvas.drawRoundRect(box, round, round, paint)
	}

	/** Smaller letters first, then "…". The paint to draw it with is left in `last`. */
	private fun fit(paint: Paint, words: String, width: Float): String {
		last = paint
		val least = paint.textSize * 0.72f
		while (paint.measureText(words) > width && paint.textSize > least) paint.textSize -= 2f
		var short = words
		while (paint.measureText(short) > width && short.length > 2) short = short.dropLast(2).trimEnd() + "…"
		return short
	}
	private var last = Paint()

	private fun check(canvas: Canvas, x: Float, y: Float, size: Float, tint: Int) {
		val mark = Path().apply {
			moveTo(x - size, y)
			lineTo(x - size * 0.25f, y + size * 0.75f)
			lineTo(x + size, y - size * 0.7f)
		}
		canvas.drawPath(mark, Paint(Paint.ANTI_ALIAS_FLAG).apply {
			style = Paint.Style.STROKE
			strokeWidth = size * 0.42f
			strokeCap = Paint.Cap.ROUND
			strokeJoin = Paint.Join.ROUND
			color = tint
		})
	}

	private fun light(c: Int) = (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) > 140

	private companion object {
		const val W = 1080
		val NIGHT = 0xFF0B1026.toInt()
		val MIST = 0xFFC9CEDF.toInt()
	}
}
