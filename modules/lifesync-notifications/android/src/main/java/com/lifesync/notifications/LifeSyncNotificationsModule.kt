package com.lifesync.notifications

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.lang.ref.WeakReference

class LiveButton : Record {
	@Field val id: String = ""
	@Field val title: String = ""
}

class LiveOptions : Record {
	@Field val id: String = ""
	@Field val channelId: String = ""
	@Field val title: String = ""
	@Field val text: String? = null
	/** Counts down to this moment (ms), and past it. */
	@Field val endsAt: Double? = null
	/** Counts up from this moment (ms). */
	@Field val startedAt: Double? = null
	/** Out of 100, or out of all `parts` together. */
	@Field val progress: Int? = null
	/** The bar in pieces, such as the sets of each exercise. */
	@Field val parts: List<Int>? = null
	/** Up to three. */
	@Field val buttons: List<LiveButton>? = null
	/** A few letters for beside the camera, when there is no clock to show. */
	@Field val chip: String? = null
	/** Takes itself down at this moment (ms), in case the app isn't there to. */
	@Field val expiresAt: Double? = null
	@Field val url: String = ""
	@Field val color: String = "#000000"
	@Field val art: String? = null
}

/**
 * The notification for something that is running now: a rest, a fast, a download.
 * On Android 16 and later the phone can lift it up beside the camera, and shows it
 * on the lock screen. Before that it is an ordinary silent notification with a clock.
 *
 * Android leaves out the place beside the camera while the app counts as being on
 * screen. A home screen with the habits widget can count too, because the launcher is
 * connected to its list. In any other app it shows.
 */
class LifeSyncNotificationsModule : Module() {
	private val context: Context
		get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

	private val manager: NotificationManager
		get() = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

	override fun definition() = ModuleDefinition {
		Name("LifeSyncNotifications")

		Events(PRESSED)

		OnCreate { current = WeakReference(this@LifeSyncNotificationsModule) }

		Constant("packageName") { context.packageName }

		Function("setPushLooks") { json: String -> Art.setPushLooks(context, json) }

		Function("setDays") { json: String -> Day.save(context, json) }

		Function("dayPutAway") { DayAwayReceiver.get(context) }

		Function("bringDayBack") { DayAwayReceiver.set(context, "") }

		// Settles when the tone has ended or was stopped.
		AsyncFunction("playTone") { file: String?, channelId: String, alarm: Boolean, promise: Promise ->
			TonePlayer.play(context, file, channelId, alarm) { promise.resolve(null) }
		}.runOnQueue(Queues.MAIN)

		AsyncFunction("stopTone") { TonePlayer.stop() }.runOnQueue(Queues.MAIN)

		AsyncFunction("showLive") { live: LiveOptions ->
			// Channels arrived in 8.0; below that it isn't worth a second path.
			if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) manager.notify(TAG, live.id.hashCode(), build(live))
		}

		AsyncFunction("hideLive") { id: String -> manager.cancel(TAG, id.hashCode()) }
	}

	private fun build(live: LiveOptions): Notification {
		val open = Intent(Intent.ACTION_VIEW, Uri.parse(live.url)).setPackage(context.packageName)
			.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
		val builder = Notification.Builder(context, live.channelId)
			.setSmallIcon(smallIcon())
			.setColor(Color.parseColor(live.color))
			.setContentTitle(live.title)
			.setContentText(live.text)
			.setOngoing(true)
			.setOnlyAlertOnce(true)
			.setVisibility(Notification.VISIBILITY_PUBLIC)
			.setCategory(if (live.progress != null) Notification.CATEGORY_PROGRESS else Notification.CATEGORY_STATUS)
			.setContentIntent(
				PendingIntent.getActivity(
					context,
					live.id.hashCode(),
					open,
					PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
				)
			)
		Art.load(context, live.art, "thumb")?.let { builder.setLargeIcon(it) }

		val clock = live.endsAt ?: live.startedAt
		if (clock != null) {
			builder.setWhen(clock.toLong()).setShowWhen(true).setUsesChronometer(true)
				.setChronometerCountDown(live.endsAt != null)
		} else {
			builder.setShowWhen(false)
		}
		live.expiresAt?.let { builder.setTimeoutAfter(maxOf(1L, it.toLong() - System.currentTimeMillis())) }

		live.buttons?.forEach {
			val press = Intent(Intent.ACTION_VIEW, Uri.parse("live://${live.id}/${it.id}")).setClass(context, LiveActionReceiver::class.java)
			val pending = PendingIntent.getBroadcast(context, 0, press, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
			builder.addAction(Notification.Action.Builder(null, it.title, pending).build())
		}

		val parts = live.parts?.filter { it > 0 }?.ifEmpty { null } ?: listOf(100)
		if (Build.VERSION.SDK_INT >= 36) {
			live.progress?.let {
				val style = Notification.ProgressStyle().setProgress(it)
				for (part in parts) style.addProgressSegment(Notification.ProgressStyle.Segment(part).setColor(Color.parseColor(live.color)))
				builder.setStyle(style)
			}
			live.chip?.let { builder.setShortCriticalText(it) }
		} else {
			live.progress?.let { builder.setProgress(parts.sum(), it, false) }
		}

		// Notification.EXTRA_REQUEST_PROMOTED_ONGOING, which needs a newer SDK to name.
		builder.extras.putBoolean("android.requestPromotedOngoing", true)
		return builder.build()
	}

	/** The lotus expo-notifications was given in app.json. */
	private fun smallIcon(): Int {
		val info = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
		val icon = info.metaData?.getInt("expo.modules.notifications.default_notification_icon") ?: 0
		return if (icon != 0) icon else info.icon
	}

	companion object {
		private const val TAG = "lifesync-live"
		private const val PRESSED = "onLivePress"
		private var current = WeakReference<LifeSyncNotificationsModule>(null)

		fun press(context: Context, id: String, action: String) {
			val module = current.get()
			if (module != null) module.sendEvent(PRESSED, mapOf("id" to id, "action" to action))
			// The app was closed, and what it was timing with it.
			else (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(TAG, id.hashCode())
		}
	}
}
