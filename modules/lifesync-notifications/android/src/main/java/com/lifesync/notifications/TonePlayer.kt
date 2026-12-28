package com.lifesync.notifications

import android.annotation.SuppressLint
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build

/**
 * Lets a reminder tone be heard without a notification, as loud as the reminder will
 * be: it plays on the notification (or alarm) volume. When that is at zero, such as on
 * a silenced phone, it uses the media volume, or the play button would seem broken.
 * One at a time; call it on the main thread.
 */
internal object TonePlayer {
	private var player: MediaPlayer? = null
	private var onEnd: (() -> Unit)? = null

	/** `file` is a bundled tone; without one it's the phone's own, as set on `channelId`. */
	fun play(context: Context, file: String?, channelId: String, alarm: Boolean, ended: () -> Unit) {
		stop()
		onEnd = ended
		val uri = (if (file != null) bundled(context, file) else ofPhone(context, channelId)) ?: return stop()
		val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
		val silent = audio.getStreamVolume(if (alarm) AudioManager.STREAM_ALARM else AudioManager.STREAM_NOTIFICATION) == 0
		val usage = if (silent) AudioAttributes.USAGE_MEDIA else if (alarm) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION
		val next = MediaPlayer()
		player = next
		try {
			next.setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
			next.setDataSource(context, uri)
			next.setOnPreparedListener { if (player === it) it.start() }
			next.setOnCompletionListener { if (player === it) stop() }
			next.setOnErrorListener { it, _, _ ->
				if (player === it) stop()
				true
			}
			next.prepareAsync()
		} catch (e: Exception) {
			stop()
			throw e
		}
	}

	fun stop() {
		player?.release()
		player = null
		val ended = onEnd
		onEnd = null
		ended?.invoke()
	}

	@SuppressLint("DiscouragedApi")
	private fun bundled(context: Context, file: String): Uri? {
		val id = context.resources.getIdentifier(file.substringBeforeLast('.'), "raw", context.packageName)
		return if (id == 0) null else Uri.parse("android.resource://${context.packageName}/$id")
	}

	private fun ofPhone(context: Context, channelId: String): Uri? {
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
			val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
			// Set to "None" there: silence is the right answer.
			manager.getNotificationChannel(channelId)?.let { return it.sound }
		}
		return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
	}
}
