import { useMoments } from "@/src/context/momentStore";
import { react } from "@/src/context/reactionStore";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { muscleHeat, recentSessions } from "@/src/services/game/training";
import { XP } from "@/src/services/game/xp";

/** Plays the finish for a workout that has just been saved. */
export function playWorkoutMoment(id: string) {
	const { workoutSessions, fitnessProfile } = useWorkoutStore.getState();
	const session = workoutSessions.find((s) => s.id === id);
	if (!session) return;
	const minutes = Math.max(0, Math.round(session.duration ?? 0));
	// Only the first two workouts a day earn XP.
	const counts = recentSessions(workoutSessions, 1).length <= XP.workoutsPerDay;
	react("joy");
	useMoments.getState().show({
		kind: "workout",
		name: session.name,
		minutes,
		sets: session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completed).length, 0),
		volume: session.totalVolume > 0 ? `${Math.round(session.totalVolume).toLocaleString()} ${fitnessProfile?.weightUnit || "kg"} lifted` : null,
		heat: muscleHeat([session]),
		xp: counts ? XP.workout + Math.min(XP.maxWorkoutMinutes, minutes) : 0,
	});
}
