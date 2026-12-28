// The card that stays in the notifications all day (Bloom): what comes next, and buttons
// to tick it off from there. A notification on Android, a Live Activity on iPhone. Also the
// evening look back. Both work from the widgets' snapshot, so they keep going with
// the app closed.
import LifeSyncDay from "@/modules/lifesync-day";
import LifeSyncNotifications from "@/modules/lifesync-notifications";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useIsBloom } from "@/src/context/gameStore";
import { readGameSnapshot } from "@/src/widgets/bloom/gameWidgets";
import type { WidgetHabit } from "@/src/widgets/TodayHabitsWidget";
import { buildHabitSnapshot, readHabitSnapshot, refreshGameWidgets, refreshHabitWidget, todayKey, writeHabitSnapshot } from "@/src/widgets/widgetSync";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { artFile, ArtId } from "./notificationArt";
import { dress, LOOKS, notifyPrefs, words } from "./notificationLook";

const CHANNEL = "today-card";
/** What the card's two buttons send (DayCard.kt). */
export const DAY_ACTION = { done: "day_done", next: "day_next" } as const;

/** Today's habits left for later, and what the card shows. */
interface Kept {
	later: { date: string; ids: string[] };
	/** What today's card shows, so it isn't put up again for nothing: that folds it shut. */
	face?: string;
	/** The card on iPhone: its day, and when it was put up (ms). */
	iphone?: { day: string; at: number };
}
const KEPT = "day_card";
const readKept = async (): Promise<Kept> => {
	const fresh = { later: { date: todayKey(), ids: [] } };
	try {
		const kept: Kept = { ...fresh, ...JSON.parse((await AsyncStorage.getItem(KEPT)) ?? "{}") };
		return kept.later.date === todayKey() ? kept : { ...kept, later: fresh.later };
	} catch {
		return fresh;
	}
};
const keep = (kept: Kept) => AsyncStorage.setItem(KEPT, JSON.stringify(kept));

const isOpen = (h: WidgetHabit) => h.done >= h.target;
const at = (day: string, time: string) => new Date(`${day}T${time}:00`);
const petals = (n: number) => `${n} ${n === 1 ? "petal" : "petals"}`;

/** The first one still closed, by the clock; ones left for later go last. */
function nextUp(habits: WidgetHabit[], later: string[]) {
	const rank = (h: WidgetHabit) => (later.includes(h.id) ? 1 + later.indexOf(h.id) : 0);
	return habits.filter((h) => !isOpen(h)).sort((a, b) => rank(a) - rank(b) || (a.at ?? "99").localeCompare(b.at ?? "99"))[0];
}

// One at a time: two at once would each see the other's card as missing.
let line: Promise<unknown> = Promise.resolve();
/** Brings the card, and what is planned for the next days, up to date. */
export function refreshDay(options: { again?: boolean } = {}): Promise<void> {
	const next = line.then(() => refresh(options.again ?? false)).catch((e) => console.warn("Today card:", e));
	line = next;
	return next.then(() => undefined);
}

async function refresh(again: boolean) {
	const [prefs, snap, game, kept] = await Promise.all([notifyPrefs(), readHabitSnapshot(), readGameSnapshot(), readKept()]);
	const today = todayKey();
	const days: Record<string, WidgetHabit[]> = { ...snap.ahead, [today]: snap.habits };
	if (LifeSyncNotifications) {
		const drawn: Record<string, object[]> = {};
		for (const [day, list] of Object.entries(days)) {
			drawn[day] = await Promise.all(
				list.map(async ({ id, name, color, done, target, art }) => ({
					...{ id, name, color, done, target },
					...(prefs.day && art && { day: await artFile(art as ArtId), moon: await artFile(art.replace("place:", "moon:") as ArtId) }),
				})),
			);
		}
		LifeSyncNotifications.setDays(JSON.stringify({ days: drawn, streak: game.streak }));
	}

	const scheduled = await Notifications.getAllScheduledNotificationsAsync();
	for (const n of scheduled) if (/^(day|evening)-/.test(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
	const shown = await Notifications.getPresentedNotificationsAsync();
	const up = shown.some((n) => n.request.identifier === `day-${today}`);

	const cards = prefs.day && snap.signedIn && Platform.OS === "android";
	for (const n of shown) {
		const id = n.request.identifier;
		if (id.startsWith("day-") && (!cards || id !== `day-${today}` || !snap.habits.length)) await Notifications.dismissNotificationAsync(id);
		if (id.startsWith("evening-") && snap.habits.every(isOpen)) await Notifications.dismissNotificationAsync(id);
	}

	const face = JSON.stringify([snap.habits, game.streak, kept.later.ids, prefs.picture]);
	const same = up && !again && kept.face === face;
	if (cards) await prepare();
	if (again) LifeSyncNotifications?.bringDayBack();
	// Swiped away: it stays away until tomorrow. Gone for another reason, such as a restarted phone, it comes back.
	const putAway = LifeSyncNotifications?.dayPutAway() === today;
	for (const [day, habits] of Object.entries(days)) {
		if (day < today || !habits.length) continue;
		if (cards && !(day === today && (putAway || same))) await putUp(day, habits, kept.later.ids, at(day, prefs.dayFrom), game.streak);
		if (prefs.evening && snap.signedIn) await lookBack(day, habits, at(day, prefs.eveningAt), prefs.tone);
	}
	const iphone = await onIphone(prefs.day && snap.signedIn, snap.habits, kept, face, game.streak, again).catch((e) => {
		console.warn("Today card on iPhone:", e);
		return kept.iphone;
	});
	await keep({ ...kept, face, iphone });
}

const HOUR = 3600_000;
/** iPhone ends a card after eight hours and only takes a new one while the app is open, so opening the app late in that time renews it. */
const LASTS = 8 * HOUR;
const RENEW = 4 * HOUR;

async function onIphone(wanted: boolean, habits: WidgetHabit[], kept: Kept, face: string, streak: number, again: boolean): Promise<Kept["iphone"]> {
	if (!LifeSyncDay?.isAllowed()) return kept.iphone;
	const shown = LifeSyncDay.isShown();
	if (!wanted || !habits.length) {
		if (shown) await LifeSyncDay.hide();
		return undefined;
	}
	const day = todayKey();
	const age = kept.iphone ? Date.now() - kept.iphone.at : Infinity;
	// Gone before its time: put away by hand, so it stays away until tomorrow.
	if (!shown && !again && kept.iphone?.day === day && age < LASTS) return kept.iphone;
	const fresh = AppState.currentState === "active" && (!shown || age > RENEW);
	if (!shown && !fresh) return kept.iphone;
	if (!fresh && kept.face === face && kept.iphone?.day === day) return kept.iphone;

	const next = nextUp(habits, kept.later.ids);
	const left = habits.filter((h) => !isOpen(h)).length;
	const midnight = new Date();
	midnight.setHours(24, 0, 0, 0);
	await LifeSyncDay.show(
		{
			day,
			done: habits.length - left,
			total: habits.length,
			habitId: next?.id ?? "",
			target: next?.target ?? 1,
			name: next?.name ?? "",
			time: next?.at ?? "",
			note: next && next.target > 1 ? `${next.done} of ${next.target} so far` : noteFor(left, habits.length, streak),
			color: next?.color ?? "",
			picture: next?.art?.replace("place:", "place-") ?? "",
			until: midnight.getTime(),
		},
		fresh,
	);
	return { day, at: fresh ? Date.now() : (kept.iphone?.at ?? Date.now()) };
}

async function prepare() {
	await Notifications.setNotificationChannelAsync(CHANNEL, {
		name: "Today",
		description: "The card with today's habits. It never makes a sound.",
		// With the others and in the status bar. Anything lower is folded away under "Silent".
		importance: Notifications.AndroidImportance.DEFAULT,
		sound: null,
		enableVibrate: false,
		showBadge: false,
	});
}

/** The line under the habit's name. */
function noteFor(left: number, all: number, streak: number) {
	if (!left) return streak > 1 ? `${streak} days in a row. See you tomorrow` : "The lotus is open. See you tomorrow";
	if (streak > 1) return `${streak} days in a row`;
	return left === all ? "The first one is the hardest" : `${left} more and the lotus is open`;
}

async function putUp(day: string, habits: WidgetHabit[], later: string[], from: Date, streak: number) {
	const now = from.getTime() <= Date.now();
	const next = nextUp(habits, day === todayKey() ? later : []);
	const left = habits.filter((h) => !isOpen(h)).length;
	const title = next ? next.name : "The lotus is open";
	const count = next && next.target > 1 ? `${next.done} of ${next.target} so far` : "";
	const body = next ? [next.at, count, `${petals(left)} to go`].filter(Boolean).join(" · ") : `All ${habits.length} done today.`;
	await Notifications.scheduleNotificationAsync({
		identifier: `day-${day}`,
		content: await dress(
			{
				title,
				body,
				sound: false,
				// Swiping it away hides it until tomorrow.
				autoDismiss: false,
				data: { type: "day_card", day, habitId: next?.id, target: next?.target, at: next?.at ?? "", note: count || noteFor(left, habits.length, streak) },
			},
			{ art: LOOKS.valley.art, tint: next?.color ?? LOOKS.valley.tint },
		),
		trigger: now ? { channelId: CHANNEL } : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: from, channelId: CHANNEL },
	});
}

async function lookBack(day: string, habits: WidgetHabit[], when: Date, tone: keyof typeof words) {
	const left = habits.filter((h) => !isOpen(h)).length;
	if (!left || when.getTime() <= Date.now()) return;
	await Notifications.scheduleNotificationAsync({
		identifier: `evening-${day}`,
		content: await dress({ ...words[tone].evening(petals(left)), sound: "default", data: { type: "evening" } }, { ...LOOKS.evening, petals: true }),
		trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: "habit-reminders" },
	});
}

/** One more (or less) for a habit in the snapshot, shown everywhere at once: the write to the server can take a moment. */
export async function tickEverywhere(habitId: string, by: 1 | -1): Promise<void> {
	const snap = await readHabitSnapshot();
	const habit = snap.habits.find((h) => h.id === habitId);
	if (!habit) return;
	habit.done = Math.max(0, Math.min(habit.target, habit.done + by));
	await writeHabitSnapshot(snap);
	await refreshDay();
	if (Platform.OS === "android") await Promise.all([refreshHabitWidget(snap), refreshGameWidgets()]);
}

/** "Skip for now": the others come first. */
export async function leaveForLater(habitId: string): Promise<void> {
	const kept = await readKept();
	const ids = [...kept.later.ids.filter((id) => id !== habitId), habitId];
	await keep({ ...kept, later: { date: todayKey(), ids } });
	await refreshDay();
}

/** Mounted once: follows the habits while the app is open. */
export function useDayCard(): void {
	const bloom = useIsBloom();
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const run = () => {
			clearTimeout(timer);
			timer = setTimeout(async () => {
				const { userId, hasLoaded } = useHabitStore.getState();
				// Not loaded yet is not the same as nothing to do; signed out is.
				if (userId && !hasLoaded) return;
				if (userId) await writeHabitSnapshot(buildHabitSnapshot());
				await refreshDay();
			}, 600);
		};
		run();
		const stop = useHabitStore.subscribe((s, p) => {
			if (s.habits !== p.habits || s.logs !== p.logs || s.userId !== p.userId || s.hasLoaded !== p.hasLoaded) run();
		});
		// iPhone only takes a new card while the app is open.
		const back = Platform.OS === "ios" ? AppState.addEventListener("change", (state) => state === "active" && run()) : undefined;
		return () => {
			clearTimeout(timer);
			back?.remove();
			stop();
		};
	}, [bloom]);
}

