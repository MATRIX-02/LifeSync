package com.lifesync.notifications

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import org.json.JSONObject
import java.io.File

/** Pictures the app has cut to size and left in its own files (src/services/notificationArt.ts). */
internal object Art {
	private const val FOLDER = "notification-art"
	private const val PREFS = "lifesync_notifications"
	private const val PUSH_LOOKS = "push_looks"

	// The name can arrive in a push, so it must not be able to point anywhere else.
	private val NAME = Regex("^[A-Za-z0-9-]{1,64}$")

	fun load(context: Context, name: String?, cut: String): Bitmap? {
		if (name == null || !NAME.matches(name)) return null
		val file = File(context.filesDir, "$FOLDER/$name-$cut.jpg")
		return if (file.isFile) BitmapFactory.decodeFile(file.path) else null
	}

	fun setPushLooks(context: Context, json: String) {
		context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(PUSH_LOOKS, json).apply()
	}

	fun pushLook(context: Context, type: String?): JSONObject? {
		if (type.isNullOrEmpty()) return null
		val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(PUSH_LOOKS, null) ?: return null
		return JSONObject(json).optJSONObject(type)
	}
}
