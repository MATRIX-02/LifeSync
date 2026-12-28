// Things that are running now, shown outside the app: beside the camera and on the
// lock screen. Android 16+ calls it a Live Update, iPhone a Live Activity (Dynamic
// Island). Older Androids get a quiet notification with the clock on it.
import LifeSyncNotifications from "@/modules/lifesync-notifications";
import { useNutritionStore } from "@/src/context/nutritionStoreDB";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { artFile } from "./notificationArt";
import { isBloom, Look, LOOKS, NIGHT } from "./notificationLook";

type LiveId = "workout" | "fast" | "update";

export interface Live {
	title: string;
	text?: string;
	/** Counts down to this moment (ms). */
	endsAt?: number;
	/** Counts up from this moment (ms). */
	startedAt?: number;
	/** Out of 100, or out of all `parts` together. */
	progress?: number;
	/** The bar in pieces, such as the sets of each exercise (Android). */
	parts?: number[];
	/** Up to three (Android). Pressing one calls `onLivePress`. */
	buttons?: { id: string; title: string }[];
	/** Beside the camera when there's no clock. Seven letters fit. */
	chip?: string;
	/** Goes away by itself at this moment (ms). */
	expiresAt?: number;
}

const KINDS: Record<LiveId, { channel: string; name: string; url: string; look: Look }> = {
	workout: { channel: "workout-live", name: "Workout in progress", url: "lifesync://workout", look: LOOKS.train },
	fast: { channel: "fasting-timer", name: "Fasting Timer", url: "lifesync://workout", look: LOOKS.fast },
	update: { channel: "app-update-progress", name: "Update downloads", url: "lifesync://two", look: LOOKS.workshop },
};

// Calls for one thing must land in the order they were made: a late "show" after
// a "hide" would leave a clock running with nothing behind it.
const lines = new Map<LiveId, Promise<unknown>>();
function inLine(id: LiveId, work: () => Promise<unknown>): Promise<void> {
	const next = (lines.get(id) ?? Promise.resolve()).then(work).catch((e) => console.warn(`Live ${id}:`, e));
	lines.set(id, next);
	return next.then(() => undefined);
}

export function showLive(id: LiveId, live: Live): Promise<void> {
	return inLine(id, () => (Platform.OS === "ios" ? showOnIsland(id, live) : showOnAndroid(id, live)));
}

export function hideLive(id: LiveId): Promise<void> {
	return inLine(id, async () => {
		if (Platform.OS === "ios") await endOnIsland(id);
		else await LifeSyncNotifications?.hideLive(id);
	});
}

/** A button on a live notification, while the app runs. */
export function onLivePress(id: LiveId, answer: (action: string) => void): () => void {
	const sub = LifeSyncNotifications?.addListener("onLivePress", (press) => press.id === id && answer(press.action));
	return () => sub?.remove();
}

// ---- Android ----

const channels = new Set<string>();

async function showOnAndroid(id: LiveId, live: Live) {
	if (!LifeSyncNotifications) return;
	const { channel, name, url, look } = KINDS[id];
	if (!channels.has(channel)) {
		await Notifications.setNotificationChannelAsync(channel, {
			name,
			importance: Notifications.AndroidImportance.LOW,
			sound: null,
			enableVibrate: false,
			showBadge: false,
		});
		channels.add(channel);
	}
	const bloom = await isBloom();
	await LifeSyncNotifications.showLive({
		...live,
		id,
		channelId: channel,
		url,
		color: bloom ? look.tint : NIGHT,
		art: bloom ? ((await artFile(look.art)) ?? undefined) : undefined,
	});
}

// ---- iPhone ----

// Kept on disk: an activity outlives the app, and only its id can end it.
const ISLAND_KEY = "live_activity_ids";
/** Apple ends an activity after eight hours, so a longer fast would stop halfway. */
const ISLAND_LIMIT = 8 * 60 * 60 * 1000;

type Island = typeof import("expo-live-activity");
// Not imported at the top: loading it anywhere but on an iPhone throws.
const island = (): Island => require("expo-live-activity");
const islandIds = async (): Promise<Partial<Record<LiveId, string>>> => JSON.parse((await AsyncStorage.getItem(ISLAND_KEY)) ?? "{}");

async function showOnIsland(id: LiveId, live: Live) {
	if (live.endsAt && live.endsAt - Date.now() > ISLAND_LIMIT) return;
	const state = {
		title: live.title,
		subtitle: live.text,
		progressBar: live.endsAt ? { date: live.endsAt } : live.progress !== undefined ? { progress: live.progress / (live.parts?.reduce((a, b) => a + b, 0) || 100) } : undefined,
		imageName: "lotus",
		dynamicIslandImageName: "lotus",
	};
	const ids = await islandIds();
	if (ids[id]) {
		try {
			island().updateActivity(ids[id], state);
			return;
		} catch {
			// Swiped away or timed out: start it again.
		}
	}
	// Throws before iOS 16.2, or when Live Activities are switched off for the app.
	const started = island().startActivity(state, {
		backgroundColor: NIGHT,
		titleColor: "#FFFFFF",
		subtitleColor: "#C9CEDF",
		progressViewTint: "#F4A9BA",
		progressViewLabelColor: "#FFFFFF",
		// The scheme is added to it.
		deepLinkUrl: KINDS[id].url.replace("lifesync:/", ""),
		timerType: "digital",
		imageSize: { width: 44, height: 44 },
		contentFit: "contain",
	});
	if (started) await AsyncStorage.setItem(ISLAND_KEY, JSON.stringify({ ...ids, [id]: started }));
}

async function endOnIsland(id: LiveId) {
	const ids = await islandIds();
	const running = ids[id];
	if (!running) return;
	delete ids[id];
	await AsyncStorage.setItem(ISLAND_KEY, JSON.stringify(ids));
	try {
		island().stopActivity(running, { title: "" });
	} catch {
		// Already gone.
	}
}

// ---- What runs by itself ----

/**
 * Keeps a fast on show for as long as it runs. Also clears a workout or download
 * left behind when the phone closed the app in the middle of it.
 */
export function watchLive(): () => void {
	void hideLive("workout");
	void hideLive("update");

	const show = (fast: ReturnType<typeof useNutritionStore.getState>["currentFasting"]) => {
		if (!fast) return void hideLive("fast");
		const endsAt = new Date(fast.startTime).getTime() + fast.targetHours * 3600_000;
		if (endsAt <= Date.now()) return void hideLive("fast");
		void showLive("fast", { title: "Fasting", text: `${fast.targetHours} hours, until ${clock(endsAt)}`, endsAt, expiresAt: endsAt });
	};
	return useNutritionStore.subscribe((now, before) => {
		// Unknown until the first load has finished, which is not the same as none.
		const loaded = before.isLoading && !now.isLoading;
		if (now.currentFasting !== before.currentFasting || loaded) show(now.currentFasting);
	});
}

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
