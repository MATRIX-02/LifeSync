package com.lifesync.notifications

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * Notes the day whose Today card was swiped away, so it isn't put back. Android sends
 * this for a swipe or "Clear all" only: a restarted phone loses the card too, and then
 * it should return.
 */
class DayAwayReceiver : BroadcastReceiver() {
	override fun onReceive(context: Context, intent: Intent) {
		set(context, intent.data?.host ?: return)
	}

	companion object {
		private const val KEY = "day"
		private fun store(context: Context) = context.getSharedPreferences("lifesync-day-away", Context.MODE_PRIVATE)

		fun get(context: Context): String = store(context).getString(KEY, "") ?: ""
		fun set(context: Context, day: String) = store(context).edit().putString(KEY, day).apply()

		fun intent(context: Context, day: String): PendingIntent = PendingIntent.getBroadcast(
			context,
			0,
			Intent(Intent.ACTION_DELETE, Uri.parse("day://$day")).setClass(context, DayAwayReceiver::class.java),
			PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
		)
	}
}
