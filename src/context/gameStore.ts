// The Bloom design (levels, character, petals) and the switch back to Classic.
// The design is per device, like the theme; `players` is also saved to the account
// (services/bloomSync.ts). XP itself is never stored: see services/game/xp.ts.
import type { CharacterId } from "@/src/constants/characters";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AppDesign = "bloom" | "classic";

export interface Player {
	character?: CharacterId;
	/** When it was chosen (ms): the latest choice wins between phones. */
	characterAt?: number;
	/** Highest level already celebrated, so each one is celebrated once. */
	seenLevel?: number;
	/** XP that history can't tell, by what earned it: quests, and habits since deleted (tidying up never costs a level). Each name counts once. */
	bank?: Record<string, number>;
	/** All of `bank` together. */
	bankedXp?: number;
	/** Quests already collected today. Their XP goes into the bank. */
	quests?: { day: number; claimed: string[] };
	/** Day (see dayNumber) the 66-day journey began. */
	journeyStart?: number;
	/** Journeys finished so far. */
	journeys?: number;
	/** When the journey was begun (ms). */
	journeyAt?: number;
	/** The last "Delete all cloud data" this phone followed (ms). */
	resetAt?: number;
}

/** XP from before it was kept by name goes under one name. */
export const bankOf = (player?: Player): Record<string, number> => player?.bank ?? (player?.bankedXp ? { before: player.bankedXp } : {});
export const totalOf = (bank: Record<string, number>) => Object.values(bank).reduce((sum, xp) => sum + xp, 0);

const deposit = (player: Player | undefined, source: string, xp: number): Player => {
	const bank = bankOf(player);
	if (source in bank) return {};
	const next = { ...bank, [source]: xp };
	return { bank: next, bankedXp: totalOf(next) };
};

interface GameState {
	/** null until the user has picked one (asked once, after the update). */
	design: AppDesign | null;
	players: Record<string, Player>;
	hydrated: boolean;
	setDesign: (design: AppDesign) => void;
	setCharacter: (userId: string, character: CharacterId) => void;
	setSeenLevel: (userId: string, level: number) => void;
	/** Keeps XP under a name, such as "habit:<id>"; the same name again does nothing. */
	bankXp: (userId: string, source: string, xp: number) => void;
	/** Collects a quest once; collecting it again does nothing. */
	claimQuest: (userId: string, day: number, id: string, xp: number) => void;
	startJourney: (userId: string, day: number, finished?: boolean) => void;
}

const patch = (players: Record<string, Player>, userId: string, next: Player) => ({
	players: { ...players, [userId]: { ...players[userId], ...next } },
});

export const useGameStore = create<GameState>()(
	persist(
		(set) => ({
			design: null,
			players: {},
			hydrated: false,
			setDesign: (design) => set({ design }),
			setCharacter: (userId, character) => set((s) => patch(s.players, userId, { character, characterAt: Date.now() })),
			setSeenLevel: (userId, seenLevel) => set((s) => patch(s.players, userId, { seenLevel })),
			bankXp: (userId, source, xp) => set((s) => patch(s.players, userId, deposit(s.players[userId], source, xp))),
			claimQuest: (userId, day, id, xp) =>
				set((s) => {
					const me = s.players[userId];
					const claimed = me?.quests?.day === day ? me.quests.claimed : [];
					if (claimed.includes(id)) return s;
					return patch(s.players, userId, {
						quests: { day, claimed: [...claimed, id] },
						...deposit(me, `quest:${day}:${id}`, xp),
					});
				}),
			startJourney: (userId, day, finished) =>
				set((s) =>
					patch(s.players, userId, {
						journeyStart: day,
						journeyAt: Date.now(),
						journeys: (s.players[userId]?.journeys ?? 0) + (finished ? 1 : 0),
					}),
				),
		}),
		{
			name: "game-prefs",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: ({ design, players }) => ({ design, players }),
			// Runs on failure too: a broken read must not hold the splash screen.
			onRehydrateStorage: () => () => useGameStore.setState({ hydrated: true }),
		},
	),
);

export const useIsBloom = () => useGameStore((s) => s.design === "bloom");
