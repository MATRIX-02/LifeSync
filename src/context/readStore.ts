// How far each book has been read, per account. Also saved to the account (services/bloomSync.ts).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface Reading {
	/** The last page opened, from 0. */
	page: number;
	/** When it was read to the end, ISO. Reading it again doesn't undo this. */
	finished?: string;
	/** When it was last open, ISO. */
	at: string;
}

interface ReadState {
	readings: Record<string, Record<string, Reading>>;
	turnTo: (userId: string, book: string, page: number, last: boolean) => void;
}

export const useReadStore = create<ReadState>()(
	persist(
		(set) => ({
			readings: {},
			turnTo: (userId, book, page, last) =>
				set((s) => {
					const mine = s.readings[userId] ?? {};
					const at = new Date().toISOString();
					const finished = mine[book]?.finished ?? (last ? at : undefined);
					return { readings: { ...s.readings, [userId]: { ...mine, [book]: { page, finished, at } } } };
				}),
		}),
		{ name: "read-store", storage: createJSONStorage(() => AsyncStorage) },
	),
);

const NONE: Record<string, Reading> = {};
export const useReadings = (userId: string) => useReadStore((s) => s.readings[userId]) ?? NONE;
