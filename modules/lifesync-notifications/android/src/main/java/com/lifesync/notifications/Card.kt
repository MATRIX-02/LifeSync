package com.lifesync.notifications

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

internal class Habit(from: JSONObject) {
	val id: String = from.optString("id")
	val name: String = from.optString("name")
	val color = Color.parseColor(from.getString("color"))
	val target = max(1, from.optInt("target", 1))
	val progress = min(1f, from.optInt("done") / target.toFloat())
	val done get() = progress >= 1f
	/** Names for Art: its painting by day and by moonlight. */
	val day: String? = from.optString("day").ifEmpty { null }
	val moon: String? = from.optString("moon").ifEmpty { null }
	val wide get() = day
}

/** The app's own letters. */
internal object Type {
	fun display(context: Context, size: Float, tint: Int) = make(context, "BloomSans-Display", size, tint)
	fun medium(context: Context, size: Float, tint: Int) = make(context, "BloomSans-Medium", size, tint)
	private fun make(context: Context, font: String, size: Float, tint: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
		typeface = runCatching { Typeface.createFromAsset(context.assets, "fonts/$font.ttf") }.getOrDefault(Typeface.DEFAULT_BOLD)
		textSize = size
		color = tint
	}
}

/** Today's habits as the app last left them: which petals are open, and the streak. */
internal class Day private constructor(val petals: List<Habit>, private val streak: Int) {
	private val open get() = petals.count { it.progress >= 1f }
	private val left get() = petals.size - open

	/** The painting, with how the day stands written on it and the lotus as far as it is open. */
	fun card(context: Context, painting: Bitmap): Bitmap {
		val out = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
		val canvas = Canvas(out)
		canvas.drawBitmap(painting, null, RectF(0f, 0f, WIDTH.toFloat(), HEIGHT.toFloat()), Paint(Paint.FILTER_BITMAP_FLAG))
		val shade = Paint()
		shade.shader = LinearGradient(0f, HEIGHT * 0.2f, 0f, HEIGHT.toFloat(), NIGHT and 0x00FFFFFF, NIGHT and 0xEBFFFFFF.toInt(), Shader.TileMode.CLAMP)
		canvas.drawRect(0f, 0f, WIDTH.toFloat(), HEIGHT.toFloat(), shade)

		lotus(canvas, 800f, 470f, 230f)

		val head = Type.display(context, 92f, Color.WHITE)
		val line = Type.medium(context, 38f, 0xFFD7DCEC.toInt())
		canvas.drawText(if (left == 0) "All open" else "$left to go", 48f, 408f, head)
		val run = if (streak > 1) "  ·  $streak days in a row" else ""
		fit(line, "$open of ${petals.size} open$run", 500f).let { canvas.drawText(it, 50f, 464f, line) }
		return out
	}

	/** The same flower as LotusBloom.tsx: a petal per habit, fanned out from the foot. */
	private fun lotus(canvas: Canvas, x: Float, y: Float, length: Float) {
		val n = petals.size
		val step = if (n > 1) min(26f, 156f / (n - 1)) else 0f
		val middle = (n - 1) / 2f
		val half = length * min(0.22f, 0.08f + 0.95f / n)
		val paint = Paint(Paint.ANTI_ALIAS_FLAG)
		// Outer petals first, so the centre one sits on top.
		for (i in petals.indices.sortedByDescending { abs(it - middle) }) {
			val petal = petals[i]
			val angle = (i - middle) * step
			val long = length * (1 - 0.2f * (abs(angle) / 78f))
			val shape = petalPath(half, long)
			canvas.save()
			canvas.translate(x, y)
			canvas.rotate(angle)
			paint.style = Paint.Style.FILL
			paint.color = NIGHT
			canvas.drawPath(shape, paint)
			paint.color = fade(petal.color, 0.28f)
			canvas.drawPath(shape, paint)
			if (petal.progress > 0) {
				val size = 0.35f + 0.65f * min(1f, petal.progress)
				canvas.save()
				canvas.scale(size, size)
				paint.color = petal.color
				canvas.drawPath(shape, paint)
				paint.color = fade(Color.WHITE, 0.18f)
				canvas.drawPath(petalPath(half * 0.42f, long * 0.92f), paint)
				canvas.restore()
			}
			paint.style = Paint.Style.STROKE
			paint.strokeWidth = max(2f, length / 80f)
			paint.color = fade(petal.color, 0.9f)
			canvas.drawPath(shape, paint)
			canvas.restore()
		}
	}

	companion object {
		private const val WIDTH = 1024
		private const val HEIGHT = 512
		private const val PREFS = "lifesync_notifications"
		private const val KEY = "days"
		private val NIGHT = 0xFF0B1026.toInt()

		fun save(context: Context, json: String) {
			context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
		}

		/** Null when there is nothing to show for today. */
		fun today(context: Context): Day? {
			val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return null
			val saved = JSONObject(json)
			val key = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
			val list = saved.optJSONObject("days")?.optJSONArray(key) ?: return null
			val petals = List(list.length()) { i -> Habit(list.getJSONObject(i)) }
			return if (petals.isEmpty()) null else Day(petals, saved.optInt("streak"))
		}

		private fun fade(color: Int, by: Float) = Color.argb((255 * by).toInt(), Color.red(color), Color.green(color), Color.blue(color))

		/** Standing on its tip at 0,0. */
		private fun petalPath(w: Float, l: Float) = Path().apply {
			moveTo(0f, 0f)
			cubicTo(w, -l * 0.28f, w * 0.8f, -l * 0.74f, 0f, -l)
			cubicTo(-w * 0.8f, -l * 0.74f, -w, -l * 0.28f, 0f, 0f)
			close()
		}

		/** Smaller letters rather than running into the lotus. */
		private fun fit(paint: Paint, words: String, width: Float): String {
			val long = paint.measureText(words)
			if (long > width) paint.textSize *= width / long
			return words
		}
	}
}
