// The Bloom design (levels, character, petals) and the switch back to Classic.
// Per device, like the theme. XP itself is never stored: see services/game/xp.ts.
import type { CharacterId } from "@/src/constants/characters";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AppDesign = "bloom" | "classic";

interface Player {
	character?: CharacterId;
	/** Highest level already celebrated, so each one is celebrated once. */
	seenLevel?: number;
	/** XP from deleted habits: tidying up never costs a level. */
	bankedXp?: number;
	/** Quests already collected today. Their XP goes into bankedXp. */
	quests?: { day: number; claimed: string[] };
	/** Day (see dayNumber) the 66-day journey began. */
	journeyStart?: number;
	/** Journeys finished so far. */
	journeys?: number;
}

interface GameState {
	/** null until the user has picked one (asked once, after the update). */
	design: AppDesign | null;
	players: Record<string, Player>;
	hydrated: boolean;
	setDesign: (design: AppDesign) => void;
	setCharacter: (userId: string, character: CharacterId) => void;
	setSeenLevel: (userId: string, level: number) => void;
	bankXp: (userId: string, xp: number) => void;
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
			setCharacter: (userId, character) => set((s) => patch(s.players, userId, { character })),
			setSeenLevel: (userId, seenLevel) => set((s) => patch(s.players, userId, { seenLevel })),
			bankXp: (userId, xp) =>
				set((s) => patch(s.players, userId, { bankedXp: (s.players[userId]?.bankedXp ?? 0) + xp })),
			claimQuest: (userId, day, id, xp) =>
				set((s) => {
					const me = s.players[userId];
					const claimed = me?.quests?.day === day ? me.quests.claimed : [];
					if (claimed.includes(id)) return s;
					return patch(s.players, userId, {
						quests: { day, claimed: [...claimed, id] },
						bankedXp: (me?.bankedXp ?? 0) + xp,
					});
				}),
			startJourney: (userId, day, finished) =>
				set((s) =>
					patch(s.players, userId, {
						journeyStart: day,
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
