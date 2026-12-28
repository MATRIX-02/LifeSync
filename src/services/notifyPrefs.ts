// Changing what LifeSync notifies about. Everything already planned carries the
// old words, picture and buttons, so it is planned again.
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { NotifyPrefs, useNotifyPrefs } from "@/src/context/notifyPrefsStore";
import { refreshDay } from "./dayCard";
import { NotificationService } from "./notificationService";

// One after the other: two at once would plan the same reminder twice.
let line: Promise<unknown> = Promise.resolve();

export function changeNotifyPrefs(change: Partial<NotifyPrefs>): Promise<void> {
	useNotifyPrefs.setState(change);
	const has = (...keys: (keyof NotifyPrefs)[]) => keys.some((k) => k in change);
	const next = line
		.then(async () => {
			if (has("snooze")) await NotificationService.ensureHabitCategory();
			if (has("habits", "tone", "picture")) await planHabits();
			if (has("bills", "picture")) await planBills();
			if (has("day", "dayFrom", "evening", "eveningAt", "tone", "picture")) await refreshDay({ again: has("day", "dayFrom") });
		})
		.catch((e) => console.warn("Reminders:", e));
	line = next;
	return next.then(() => undefined);
}

async function planHabits() {
	for (const habit of useHabitStore.getState().habits) {
		if (!habit.isArchived && habit.notificationEnabled && habit.notificationTime) await NotificationService.scheduleHabitReminders(habit);
	}
}

async function planBills() {
	const { billReminders, currency, lastLoadedAt } = useFinanceStore.getState();
	const on = useNotifyPrefs.getState().bills;
	// Without the list there would be nothing to put back.
	if (on && lastLoadedAt === null) return;
	for (const n of await NotificationService.getAllScheduledNotifications()) {
		if (n.content.data?.type === "bill_reminder") await NotificationService.cancelNotification(n.identifier);
	}
	if (!on) return;
	for (const b of billReminders) {
		if (!b.isPaid) await NotificationService.scheduleBillReminder(b.id, b.name, b.amount, b.dueDate, b.reminderDays, currency);
	}
}
