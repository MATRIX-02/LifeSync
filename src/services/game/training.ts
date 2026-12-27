/** What the body has been through lately. Pure, shared by FitZone and the finish moment. */
import type { MuscleGroup, WorkoutSession } from "@/src/types/workout";
import { dayNumber } from "./xp";

type Session = Pick<WorkoutSession, "exercises" | "date" | "isCompleted">;

/** 0-100 per muscle: finished sets against the hardest-worked one. */
export function muscleHeat(sessions: Pick<Session, "exercises">[]): Partial<Record<MuscleGroup, number>> {
	const sets: Partial<Record<MuscleGroup, number>> = {};
	let most = 0;
	for (const session of sessions) {
		for (const exercise of session.exercises ?? []) {
			const done = exercise.sets.filter((s) => s.completed).length;
			if (!done) continue;
			for (const muscle of exercise.targetMuscles ?? []) {
				sets[muscle] = (sets[muscle] ?? 0) + done;
				most = Math.max(most, sets[muscle]!);
			}
		}
	}
	for (const muscle in sets) sets[muscle as MuscleGroup] = Math.round((100 * sets[muscle as MuscleGroup]!) / most);
	return sets;
}

/** Finished sessions from the last `days` days, today included. */
export const recentSessions = <T extends Session>(sessions: T[], days: number, now = new Date()): T[] => {
	const today = dayNumber(now);
	return sessions.filter((s) => {
		const d = dayNumber(s.date);
		return s.isCompleted !== false && d <= today && d > today - days;
	});
};

/** The big areas people plan around, and the muscles that count towards them. */
const AREAS: { name: string; muscles: MuscleGroup[] }[] = [
	{ name: "Chest", muscles: ["chest"] },
	{ name: "Back", muscles: ["back", "lats", "traps", "lower_back"] },
	{ name: "Legs", muscles: ["legs", "quadriceps", "hamstrings", "glutes", "calves"] },
	{ name: "Shoulders", muscles: ["shoulders"] },
	{ name: "Arms", muscles: ["biceps", "triceps", "forearms"] },
	{ name: "Core", muscles: ["abs", "obliques"] },
];

/** The area left alone the longest, for areas trained at least once in 60 days. */
export function longestRest(sessions: Session[], now = new Date()): { name: string; days: number } | null {
	const today = dayNumber(now);
	const last = new Map<string, number>();
	for (const session of recentSessions(sessions, 60, now)) {
		const day = dayNumber(session.date);
		const muscles = new Set(session.exercises?.filter((e) => e.sets.some((s) => s.completed)).flatMap((e) => e.targetMuscles ?? []));
		for (const area of AREAS) {
			if (area.muscles.some((m) => muscles.has(m))) last.set(area.name, Math.max(last.get(area.name) ?? 0, day));
		}
	}
	let out: { name: string; days: number } | null = null;
	for (const [name, day] of last) if (!out || today - day > out.days) out = { name, days: today - day };
	return out;
}
