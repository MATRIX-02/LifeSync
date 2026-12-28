// How a notification looks and reads in Bloom: its own painting, its own colour
// and words without the shouting. Classic keeps the ones it always had.
import type { NotificationContentInput } from "expo-notifications";
import LifeSyncNotifications from "@/modules/lifesync-notifications";
import { useGameStore } from "@/src/context/gameStore";
import { CLASSIC_PREFS, NotifyPrefs, Tone, useNotifyPrefs } from "@/src/context/notifyPrefsStore";
import { artFile, ArtId, attachmentFor } from "./notificationArt";

export interface Look {
	art: ArtId;
	/** Tints the icon and the buttons. */
	tint: string;
	/** Shows the painting across the opened notification too. Leave out when the words matter more. */
	wide?: boolean;
	/** Writes how the day stands on the painting, with the lotus (Android). */
	petals?: boolean;
	title?: string;
	body?: string;
}

/** The night the lotus stands on in the app icon. */
export const NIGHT = "#0B1026";

/** Each module keeps to its own place in the valley. */
export const LOOKS = {
	water: { art: "place:glass", tint: "#1E88C9", wide: true },
	bill: { art: "scene:pond", tint: "#12806A", wide: true },
	money: { art: "scene:pond", tint: "#12806A" },
	fast: { art: "place:tea", tint: "#B4571B", wide: true },
	train: { art: "place:weights", tint: "#C4392F" },
	valley: { art: "scene:dawn", tint: "#C2417C", wide: true },
	evening: { art: "place:bath", tint: "#B4571B", wide: true },
	workshop: { art: "scene:workshop", tint: "#A8611A" },
} satisfies Record<string, Look>;

/** What it says when the user hasn't written anything, in the tone they picked. */
export const words: Record<Tone, { habit: string; evening: (left: string) => { title: string; body: string } }> = {
	gentle: {
		habit: "Its petal is still closed today.",
		evening: (left) => ({ title: "A look back at today", body: `${left} still closed. There is time for one more.` }),
	},
	plain: {
		habit: "Time for this one.",
		evening: (left) => ({ title: "Still open today", body: `${left} to go before the day ends.` }),
	},
	tough: {
		habit: "You said you would. Do it now.",
		evening: (left) => ({ title: "You're not done yet", body: `${left} to go. Finish what you started.` }),
	},
};

/** Background tasks start before the saved design has been read. */
async function loaded(store: typeof useGameStore | typeof useNotifyPrefs) {
	if (store.getState().hydrated) return;
	await new Promise<void>((done) => {
		const stop = store.subscribe((s: { hydrated: boolean }) => {
			if (!s.hydrated) return;
			stop();
			done();
		});
	});
}

export async function isBloom(): Promise<boolean> {
	await loaded(useGameStore);
	return useGameStore.getState().design === "bloom";
}

/** What the user chose under Settings > Reminders. */
export async function notifyPrefs(): Promise<NotifyPrefs> {
	if (!(await isBloom())) return CLASSIC_PREFS;
	await loaded(useNotifyPrefs);
	return useNotifyPrefs.getState();
}

/** The content as it is in Classic; in Bloom, dressed in its look. */
export async function dress(plain: NotificationContentInput, look: Look | null): Promise<NotificationContentInput> {
	if (!look || !(await isBloom())) return plain;
	const { picture } = await notifyPrefs();
	const file = picture === "none" ? null : await artFile(look.art);
	const wide = !!look.wide && picture === "full";
	return {
		...plain,
		title: look.title ?? plain.title,
		body: look.body ?? plain.body,
		color: look.tint,
		// Read by modules/lifesync-notifications; `look` lets Snooze dress the next one.
		data: { ...plain.data, look, ...(file && { art: file, tint: look.tint, wide, petals: !!look.petals }) },
		...(file && { attachments: await attachmentFor(file) }),
	};
}

/** Pushes arrive from a server that doesn't know the design, so Android keeps their looks. */
export async function preparePushLooks(): Promise<void> {
	if (!LifeSyncNotifications) return;
	const looks: Record<string, object> = {};
	if (await isBloom()) {
		const pushes: Record<string, Look> = {
			split_reminder: LOOKS.money,
			group_invitation: LOOKS.money,
			admin_message: LOOKS.valley,
			app_update: LOOKS.workshop,
		};
		for (const [type, { art, tint, wide }] of Object.entries(pushes)) {
			const file = await artFile(art);
			if (file) looks[type] = { art: file, tint, wide: !!wide };
		}
	}
	LifeSyncNotifications.setPushLooks(JSON.stringify(looks));
}
