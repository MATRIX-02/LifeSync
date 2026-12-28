// Quiet minutes, per account. Sittings are also saved to the account
// (services/bloomSync.ts); the sound and the lengths are this phone's.
import type { PracticeId, SoundId } from "@/src/data/calm";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface Sitting {
	/** When it ended, ISO. */
	date: string;
	minutes: number;
	practice: PracticeId;
}

interface CalmState {
	sittings: Record<string, Sitting[]>;
	sound: SoundId;
	/** The length last used for each practice. */
	lengths: Partial<Record<PracticeId, number>>;
	add: (userId: string, sitting: Sitting) => void;
	setSound: (sound: SoundId) => void;
	setLength: (id: PracticeId, minutes: number) => void;
}

export const useCalmStore = create<CalmState>()(
	persist(
		(set) => ({
			sittings: {},
			sound: "stream",
			lengths: {},
			add: (userId, sitting) => set((s) => ({ sittings: { ...s.sittings, [userId]: [...(s.sittings[userId] ?? []), sitting] } })),
			setSound: (sound) => set({ sound }),
			setLength: (id, minutes) => set((s) => ({ lengths: { ...s.lengths, [id]: minutes } })),
		}),
		{ name: "calm-store", storage: createJSONStorage(() => AsyncStorage) },
	),
);

const NONE: Sitting[] = [];
export const useSittings = (userId: string) => useCalmStore((s) => s.sittings[userId]) ?? NONE;
