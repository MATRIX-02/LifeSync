import { characterById, defaultCharacterFor } from "@/src/constants/characters";
import { useAuthStore } from "@/src/context/authStore";
import { useSittings } from "@/src/context/calmStore";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useGameStore } from "@/src/context/gameStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { useBloomSettled } from "@/src/services/bloomSync";
import { computeProgress, dayNumber, GameProgress } from "@/src/services/game/xp";

// One result shared by every screen that shows XP. The stores replace their
// arrays on each change, so unchanged references mean an unchanged answer.
let cache: { deps: unknown[]; value: GameProgress } | null = null;

/** The user's level, streak, stats and character. */
export function useGameProgress() {
	const userId = useAuthStore((s) => s.user?.id) ?? "local";
	const email = useAuthStore((s) => s.user?.email);
	const habits = useHabitStore((s) => s.habits);
	const logs = useHabitStore((s) => s.logs);
	const workouts = useWorkoutStore((s) => s.workoutSessions);
	const transactions = useFinanceStore((s) => s.transactions);
	const sittings = useSittings(userId);
	const player = useGameStore((s) => s.players[userId]);

	const deps = [habits, logs, workouts, transactions, sittings, player?.bankedXp, dayNumber(new Date())];
	if (!cache || cache.deps.some((d, i) => d !== deps[i])) {
		cache = {
			deps,
			value: computeProgress({ habits, logs, workouts, transactions, sittings, bankedXp: player?.bankedXp }),
		};
	}

	const character = characterById(player?.character ?? defaultCharacterFor(email));
	return {
		...cache.value,
		userId,
		player,
		character,
		art: character.art[cache.value.stage.id],
	};
}

/** True once everything XP is made of has loaded, so the level is final. */
export function useGameReady() {
	const habits = useHabitStore((s) => s.hasLoaded);
	const workouts = useWorkoutStore((s) => !s.isLoading);
	const finance = useFinanceStore((s) => s.lastLoadedAt !== null);
	// Quests and sittings made on another phone.
	const extra = useBloomSettled(useAuthStore((s) => s.user?.id));
	return habits && workouts && finance && extra;
}
