package com.lifesync.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** A button on a live notification. What is running lives in the app, so the app answers it. */
class LiveActionReceiver : BroadcastReceiver() {
	override fun onReceive(context: Context, intent: Intent) {
		val id = intent.data?.host ?: return
		val action = intent.data?.lastPathSegment ?: return
		LifeSyncNotificationsModule.press(context, id, action)
	}
}
