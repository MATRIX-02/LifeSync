import { useSittings } from "@/src/context/calmStore";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useGameStore } from "@/src/context/gameStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { QUEST_BONUS, questsFor } from "@/src/services/game/quests";
import { dayNumber } from "@/src/services/game/xp";
import { useGameProgress } from "./useGameProgress";

/** Today's three quests, what's been collected, and the way to collect. */
export function useQuests() {
	const { userId, player, perHabit } = useGameProgress();
	const habits = useHabitStore((s) => s.habits);
	const workouts = useWorkoutStore((s) => s.workoutSessions);
	const transactions = useFinanceStore((s) => s.transactions);
	const sittings = useSittings(userId);
	const isModuleEnabled = useModuleStore((s) => s.isModuleEnabled);
	const claimQuest = useGameStore((s) => s.claimQuest);

	const now = new Date();
	const day = dayNumber(now);
	const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
	const quests = questsFor({
		day,
		modules: { habits: isModuleEnabled("habits"), workout: isModuleEnabled("workout"), finance: isModuleEnabled("finance") },
		habits,
		perHabit,
		workouts,
		moneyToday: transactions.filter((t) => String(t.date).slice(0, 10) === today).length,
		quietToday: sittings.filter((s) => dayNumber(s.date) === day).reduce((n, s) => n + s.minutes, 0),
	});
	const claimed = player?.quests?.day === day ? player.quests.claimed : [];

	return {
		quests: quests.map((q) => ({ ...q, ready: q.done >= q.target, collected: claimed.includes(q.id) })),
		collect: (id: string) => {
			const quest = quests.find((q) => q.id === id);
			if (!quest || quest.done < quest.target || claimed.includes(id)) return;
			claimQuest(userId, day, id, quest.xp);
			if (quests.length === 3 && quests.every((q) => q.id === id || claimed.includes(q.id))) {
				claimQuest(userId, day, "bonus", QUEST_BONUS);
			}
		},
	};
}
