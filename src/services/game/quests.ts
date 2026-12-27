/**
 * Three small quests a day, the same three all day. Progress is read from what
 * was logged; collecting one banks its XP (gameStore.claimQuest).
 */
import type { Habit } from "@/src/types";
import { dayNumber, HabitToday } from "./xp";

export const QUEST_BONUS = 20;
export const JOURNEY_DAYS = 66;

export interface Quest {
	id: string;
	title: string;
	done: number;
	target: number;
	xp: number;
	icon: string;
}

interface QuestInput {
	day: number;
	modules: { habits: boolean; workout: boolean; finance: boolean };
	habits: Habit[];
	perHabit: Map<string, HabitToday>;
	workouts: { date: Date | string; duration?: number; isCompleted?: boolean }[];
	/** Transactions dated today. */
	moneyToday: number;
	/** Quiet minutes today. Left out, the quest isn't offered. */
	quietToday?: number;
}

/** Same day, same order: a small hash instead of Math.random. */
const roll = (day: number, id: string) => {
	let h = day * 2654435761;
	for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
	return h >>> 0;
};

export function questsFor({ day, modules, habits, perHabit, workouts, moneyToday, quietToday }: QuestInput): Quest[] {
	const pool: Quest[] = [];
	const due = habits.filter((h) => !h.isArchived && (perHabit.get(h.id)?.target ?? 0) > 0);
	const finished = due.filter((h) => {
		const t = perHabit.get(h.id)!;
		return t.done >= t.target;
	});

	if (modules.habits && due.length > 0) {
		const some = Math.min(3, due.length);
		pool.push({ id: "some", title: some === 1 ? "Finish one habit" : `Finish ${some} habits`, done: finished.length, target: some, xp: 15, icon: "leaf" });
		if (due.length > 3) {
			pool.push({ id: "all", title: "Finish every habit today", done: finished.length, target: due.length, xp: 30, icon: "flower" });
		}
		const oldest = due.reduce((a, b) => ((perHabit.get(b.id)?.streak ?? 0) > (perHabit.get(a.id)?.streak ?? 0) ? b : a));
		pool.push({
			id: "streak",
			title: `Keep “${oldest.name}” going`,
			done: finished.includes(oldest) ? 1 : 0,
			target: 1,
			xp: 15,
			icon: "flame",
		});
	}
	const trained = workouts.filter((w) => w.isCompleted !== false && dayNumber(w.date) === day);
	if (modules.workout) {
		pool.push({ id: "train", title: "Finish a workout", done: trained.length, target: 1, xp: 25, icon: "barbell" });
		const minutes = trained.reduce((n, w) => n + (w.duration ?? 0), 0);
		pool.push({ id: "minutes", title: "Train for 30 minutes", done: Math.round(minutes), target: 30, xp: 25, icon: "timer" });
	}
	if (modules.finance) {
		pool.push({ id: "money", title: "Note one payment from today", done: moneyToday, target: 1, xp: 15, icon: "wallet" });
	}

	if (quietToday !== undefined) {
		pool.push({ id: "quiet", title: "Sit quietly for 5 minutes", done: quietToday, target: 5, xp: 20, icon: "flower" });
	}

	// One from each module first, then whatever the day rolls. The two workout
	// quests never land on the same day.
	const sorted = pool.sort((a, b) => roll(day, a.id) - roll(day, b.id));
	const group = (q: Quest) => (q.id === "train" || q.id === "minutes" ? "w" : q.id === "money" ? "m" : q.id === "quiet" ? "c" : "h");
	const picked: Quest[] = [];
	for (const q of sorted) if (picked.length < 3 && !picked.some((p) => group(p) === group(q))) picked.push(q);
	for (const q of sorted) if (picked.length < 3 && !picked.includes(q) && group(q) === "h") picked.push(q);
	return picked.map((q) => ({ ...q, done: Math.min(q.done, q.target) }));
}

/** Good days since the journey began, out of 66. They don't have to be in a row. */
export const journeyDays = (active: Set<number>, start: number | undefined, today: number) => {
	if (start === undefined) return 0;
	let n = 0;
	for (const day of active) if (day >= start && day <= today) n++;
	return Math.min(JOURNEY_DAYS, n);
};
