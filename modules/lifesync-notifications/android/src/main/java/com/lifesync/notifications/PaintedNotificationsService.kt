package com.lifesync.notifications

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.util.Log
import expo.modules.notifications.notifications.model.NotificationAction
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import expo.modules.notifications.service.interfaces.PresentationDelegate
import org.json.JSONObject
import expo.modules.notifications.notifications.model.Notification as ExpoNotification

/** Expo's receiver, except that what it posts can carry a painting. */
class PaintedNotificationsService : NotificationsService() {
	override fun getPresentationDelegate(context: Context): PresentationDelegate = PaintedPresentationDelegate(context)
}

/**
 * Expo builds the whole notification (channel, buttons, tap); this only adds the
 * picture afterwards. The app says which in `data`: `art` is a name from Art, and
 * `wide` shows it across the opened notification as well. A push from a server
 * names no art, so its `type` is looked up in what the app left with setPushLooks.
 * With `petals`, how the day stands is drawn on it at this moment, not when it was planned.
 */
private class PaintedPresentationDelegate(context: Context) : ExpoPresentationDelegate(context) {
	override suspend fun createNotification(
		notification: ExpoNotification,
		notificationBehavior: NotificationBehaviorRecord?
	): Notification {
		val plain = super.createNotification(notification, notificationBehavior)
		return try {
			val data = notification.notificationRequest.content.body
			if (data?.optString("type") == "day_card") dayCard(plain, notification, data) else paint(plain, data)
		} catch (e: Exception) {
			// A reminder without its picture is still a reminder.
			Log.w("LifeSync", "Could not paint a notification", e)
			plain
		}
	}

	private fun paint(plain: Notification, data: JSONObject?): Notification {
		if (data == null) return plain
		val look = if (data.has("art")) data else Art.pushLook(context, data.optString("type")) ?: return plain
		val art = look.optString("art")
		val thumb = Art.load(context, art, "thumb") ?: return plain
		val day = if (look.optBoolean("petals")) Day.today(context) else null
		val builder = Notification.Builder.recoverBuilder(context, plain).setLargeIcon(thumb)
		look.optString("tint").takeIf { it.isNotEmpty() }?.let { builder.setColor(Color.parseColor(it)) }
		if (look.optBoolean("wide")) {
			Art.load(context, art, "wide")?.let {
				// The small copy makes way for the large one when opened.
				builder.setStyle(Notification.BigPictureStyle().bigPicture(day?.card(context, it) ?: it).bigLargeIcon(null as Bitmap?))
			}
		}
		return builder.build()
	}

	private fun dayCard(plain: Notification, notification: ExpoNotification, data: JSONObject): Notification {
		clearOtherDays(data.optString("day"))
		val day = Day.today(context) ?: return plain
		val card = DayCard(context, day.petals, data.optString("habitId"), data.optString("at"), data.optString("note"))
		return Notification.Builder.recoverBuilder(context, plain)
			.setDeleteIntent(DayAwayReceiver.intent(context, data.optString("day")))
			.setCustomContentView(card.folded())
			.setCustomBigContentView(card.open { action ->
				// Answered by habitReminderActions.ts, like a button.
				NotificationsService.createNotificationResponseIntent(context, notification, NotificationAction(action, action, false))
			})
			.build()
	}

	/** A new morning's card can arrive with the app closed, while yesterday's is still up. */
	private fun clearOtherDays(day: String) {
		val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
		for (shown in manager.activeNotifications) {
			val tag = shown.tag ?: continue
			if (tag.startsWith("day-") && tag != "day-$day") manager.cancel(tag, shown.id)
		}
	}
}
