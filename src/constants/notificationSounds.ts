// Tones bundled with the app for habit reminders and alarms.
//
// The files live in assets/sounds/notifications and are registered with the
// expo-notifications plugin in app.json, which copies them into the native
// bundle (res/raw on Android) at build time. Adding a tone therefore needs:
// the file, an entry in app.json, an entry here - and a new native build.
//
// `id` is what a habit stores. It must stay stable: it is persisted in the
// database and baked into Android channel ids.

export type SoundKind = "reminder" | "alarm";

export interface NotificationSound {
	id: string;
	label: string;
	kind: SoundKind;
	/** File name as bundled - the name a notification references. */
	file: string;
	/** For in-app preview. */
	asset: number;
	/** Made for Bloom (scripts/generate-garden-tones.mjs). */
	garden?: boolean;
}

/** Use the phone's own tone. Changed from Android's channel settings. */
export const SYSTEM_SOUND_ID = "system";

export const NOTIFICATION_SOUNDS: NotificationSound[] = [
	{
		id: "petal",
		label: "Petals",
		kind: "reminder",
		garden: true,
		file: "ls_petal.wav",
		asset: require("@/assets/sounds/notifications/ls_petal.wav"),
	},
	{
		id: "glass",
		label: "Wind chime",
		kind: "reminder",
		garden: true,
		file: "ls_glass.wav",
		asset: require("@/assets/sounds/notifications/ls_glass.wav"),
	},
	{
		id: "dew",
		label: "Dewdrops",
		kind: "reminder",
		garden: true,
		file: "ls_dew.wav",
		asset: require("@/assets/sounds/notifications/ls_dew.wav"),
	},
	{
		id: "bamboo",
		label: "Bamboo",
		kind: "reminder",
		garden: true,
		file: "ls_bamboo.wav",
		asset: require("@/assets/sounds/notifications/ls_bamboo.wav"),
	},
	{
		id: "koto",
		label: "Koto",
		kind: "reminder",
		garden: true,
		file: "ls_koto.wav",
		asset: require("@/assets/sounds/notifications/ls_koto.wav"),
	},
	{
		id: "bowl",
		label: "Singing bowl",
		kind: "reminder",
		garden: true,
		file: "ls_bowl.wav",
		asset: require("@/assets/sounds/notifications/ls_bowl.wav"),
	},
	{
		id: "alarm_dawn",
		label: "Dawn",
		kind: "alarm",
		garden: true,
		file: "ls_alarm_dawn.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_dawn.wav"),
	},
	{
		id: "alarm_temple",
		label: "Temple bell",
		kind: "alarm",
		garden: true,
		file: "ls_alarm_temple.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_temple.wav"),
	},
	{
		id: "chime",
		label: "Chime",
		kind: "reminder",
		file: "ls_chime.wav",
		asset: require("@/assets/sounds/notifications/ls_chime.wav"),
	},
	{
		id: "bell",
		label: "Bell",
		kind: "reminder",
		file: "ls_bell.wav",
		asset: require("@/assets/sounds/notifications/ls_bell.wav"),
	},
	{
		id: "marimba",
		label: "Marimba",
		kind: "reminder",
		file: "ls_marimba.wav",
		asset: require("@/assets/sounds/notifications/ls_marimba.wav"),
	},
	{
		id: "harp",
		label: "Harp",
		kind: "reminder",
		file: "ls_harp.wav",
		asset: require("@/assets/sounds/notifications/ls_harp.wav"),
	},
	{
		id: "pop",
		label: "Pop",
		kind: "reminder",
		file: "ls_pop.wav",
		asset: require("@/assets/sounds/notifications/ls_pop.wav"),
	},
	{
		id: "ding",
		label: "Ding",
		kind: "reminder",
		file: "ls_ding.wav",
		asset: require("@/assets/sounds/notifications/ls_ding.wav"),
	},
	{
		id: "water_pour",
		label: "Water Pour",
		kind: "reminder",
		file: "ls_water_pour.wav",
		asset: require("@/assets/sounds/notifications/ls_water_pour.wav"),
	},
	{
		id: "alarm_classic",
		label: "Classic Beep",
		kind: "alarm",
		file: "ls_alarm_classic.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_classic.wav"),
	},
	{
		id: "alarm_digital",
		label: "Digital",
		kind: "alarm",
		file: "ls_alarm_digital.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_digital.wav"),
	},
	{
		id: "alarm_rising",
		label: "Rising Bells",
		kind: "alarm",
		file: "ls_alarm_rising.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_rising.wav"),
	},
	{
		id: "alarm_morning",
		label: "Morning Tune",
		kind: "alarm",
		file: "ls_alarm_morning.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_morning.wav"),
	},
	{
		id: "alarm_siren",
		label: "Siren",
		kind: "alarm",
		file: "ls_alarm_siren.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_siren.wav"),
	},
	{
		id: "alarm_pulse",
		label: "Pulse",
		kind: "alarm",
		file: "ls_alarm_pulse.wav",
		asset: require("@/assets/sounds/notifications/ls_alarm_pulse.wav"),
	},
];

export const getSound = (id?: string | null): NotificationSound | undefined =>
	id ? NOTIFICATION_SOUNDS.find((s) => s.id === id) : undefined;

/**
 * Tones offered for a kind. Every tone works for either kind - an alarm can
 * use a short chime - so the kind only decides which are listed first.
 * Classic keeps its own list; a garden tone shows there only once it's chosen.
 */
export const soundsFor = (kind: SoundKind, bloom: boolean, chosen?: string): NotificationSound[] => {
	const offered = NOTIFICATION_SOUNDS.filter((s) => bloom || !s.garden || s.id === chosen);
	const rank = (s: NotificationSound) => (s.kind === kind ? 0 : 2) + (s.garden ? 0 : 1);
	return offered.map((s) => [rank(s), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
};

export const soundLabel = (id?: string | null): string =>
	!id || id === SYSTEM_SOUND_ID ? "System default" : getSound(id)?.label ?? "System default";
