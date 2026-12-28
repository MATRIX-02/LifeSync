// What LifeSync may notify about in Bloom, and how (Settings > Reminders).
// Per device, like the tones: it's about this phone, not the user's data.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Tone = "gentle" | "plain" | "tough";
export type Picture = "full" | "small" | "none";

export interface NotifyPrefs {
	habits: boolean;
	bills: boolean;
	/** The card that stays all day, from this time on (HH:MM). */
	day: boolean;
	dayFrom: string;
	/** One look back, only when something is still open. */
	evening: boolean;
	eveningAt: string;
	/** Minutes. */
	snooze: number;
	tone: Tone;
	picture: Picture;
}

const DEFAULTS: NotifyPrefs = {
	habits: true,
	bills: true,
	day: true,
	dayFrom: "07:00",
	evening: false,
	eveningAt: "21:00",
	snooze: 10,
	tone: "gentle",
	picture: "full",
};

/** Classic has no such page, so nothing chosen in Bloom may follow someone there. */
export const CLASSIC_PREFS: NotifyPrefs = { ...DEFAULTS, day: false };

export const useNotifyPrefs = create<NotifyPrefs & { hydrated: boolean }>()(
	persist((): NotifyPrefs & { hydrated: boolean } => ({ ...DEFAULTS, hydrated: false }), {
		name: "notify-prefs",
		storage: createJSONStorage(() => AsyncStorage),
		partialize: ({ hydrated: _, ...prefs }) => prefs as NotifyPrefs & { hydrated: boolean },
		onRehydrateStorage: () => () => useNotifyPrefs.setState({ hydrated: true }),
	}),
);
