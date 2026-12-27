/**
 * XP, levels and character stages. Pure maths: everything is derived from what
 * the user already logged (habit logs, workouts, transactions), so history
 * counts from day one, undoing a tick takes its XP back, and nothing extra has
 * to be stored in Supabase.
 */
import { Habit, HabitLog } from "@/src/types";
import { Frequency, isActiveOn, normalizeFrequency } from "@/src/utils/frequency";

export const XP = {
	habit: 20,
	/** Extra for habits done several times a day, per completion past the first. */
	perExtraCompletion: 2,
	maxExtraCompletions: 20,
	/** A habit done on a day it wasn't due. */
	bonusDay: 10,
	/** +1 per day of that habit's streak, up to this. */
	maxStreakBonus: 10,
	/** Every habit due that day finished (needs at least two). */
	fullBloom: 25,
	workout: 60,
	/** +1 per workout minute, up to this. */
	maxWorkoutMinutes: 60,
	workoutsPerDay: 2,
	/** Once per day with money tracked. */
	moneyDay: 10,
	/** Once per day with a quiet sitting. */
	calmDay: 10,
	/** +1 per quiet minute, up to this many a day. */
	maxCalmMinutes: 20,
} as const;

/** XP for a day with `minutes` of sitting. */
export const calmXp = (minutes: number) =>
	minutes < 1 ? 0 : XP.calmDay + Math.min(XP.maxCalmMinutes, Math.floor(minutes));

/** A shield is earned every 7 days of a streak and saves one missed day. */
export const SHIELD_EVERY = 7;
export const MAX_SHIELDS = 2;

export const STAGES = [
	{ id: 1, name: "Drifter", from: 1 },
	{ id: 2, name: "Runner", from: 10 },
	{ id: 3, name: "Vanguard", from: 25 },
	{ id: 4, name: "Ascendant", from: 50 },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

/** XP needed to go from `level` to the next one. */
export const xpForLevel = (level: number) => 100 + 20 * (level - 1);

/** Total XP at which `level` starts. */
export const xpAtLevel = (level: number) => {
	const n = level - 1;
	return 100 * n + 10 * n * (n - 1);
};

export function levelFor(xp: number) {
	// Inverse of xpAtLevel, then nudged to absorb rounding.
	let level = Math.max(1, Math.floor((-90 + Math.sqrt(8100 + 40 * Math.max(0, xp))) / 20) + 1);
	while (xpAtLevel(level + 1) <= xp) level++;
	while (level > 1 && xpAtLevel(level) > xp) level--;
	const into = Math.max(0, xp - xpAtLevel(level));
	return { level, into, need: xpForLevel(level) };
}

export const stageFor = (level: number) =>
	[...STAGES].reverse().find((s) => level >= s.from) ?? STAGES[0];

export const nextStage = (level: number) => STAGES.find((s) => s.from > level) ?? null;

/** Local calendar day as a whole number, so streaks are simple arithmetic. */
export const dayNumber = (value: Date | string | number): number => {
	const d = value instanceof Date ? value : new Date(value);
	return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};

const dateOf = (day: number) => {
	const d = new Date(day * 86400000);
	return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

const targetOn = (freq: Frequency, day: number, weekdays: Set<number> | null): number => {
	if (weekdays) {
		// 1 Jan 1970 was a Thursday.
		if (!weekdays.has((((day + 4) % 7) + 7) % 7)) return 0;
	} else if (freq.schedule.kind === "every_n_days" && !isActiveOn(freq, dateOf(day))) {
		return 0;
	}
	return Math.max(1, freq.perDay.times?.length || freq.perDay.target || 1);
};

/** XP for one habit on one day. `streak` counts that day when it's complete. */
const habitDayXp = (done: number, target: number, streak: number) => {
	if (done <= 0) return 0;
	if (target === 0) return XP.bonusDay;
	const full = XP.habit + Math.min(XP.maxExtraCompletions, XP.perExtraCompletion * (target - 1));
	if (done < target) return Math.floor((full * done) / target);
	return full + Math.min(XP.maxStreakBonus, streak);
};

export interface HabitToday {
	/** Days in a row, ignoring days the habit isn't due. */
	streak: number;
	/** What finishing it today is worth, or was worth if it's already done. */
	reward: number;
	done: number;
	target: number;
}

interface HabitTotals {
	xp: number;
	today: HabitToday;
}

function walkHabit(
	habit: Habit,
	perDay: Map<number, number>,
	today: number,
	onDay?: (day: number, due: boolean, complete: boolean) => void,
): HabitTotals {
	const freq = normalizeFrequency(habit.frequency, habit.notificationTime);
	const weekdays =
		freq.schedule.kind === "weekdays" && freq.schedule.days.length
			? new Set(freq.schedule.days)
			: null;
	const created = dayNumber(habit.createdAt);
	const archived = habit.isArchived && habit.archivedAt ? dayNumber(habit.archivedAt) : Infinity;
	let first = created;
	for (const day of perDay.keys()) if (day < first) first = day;

	let xp = 0;
	let streak = 0;
	let now: HabitToday = { streak: 0, reward: 0, done: 0, target: 0 };
	for (let day = first; day <= today; day++) {
		const done = perDay.get(day) ?? 0;
		const target = targetOn(freq, day, weekdays);
		const complete = target > 0 ? done >= target : done > 0;
		if (target > 0) {
			if (complete) streak++;
			// Today is still open: an unfinished today doesn't break the streak.
			else if (day !== today) streak = 0;
		}
		xp += habitDayXp(done, target, streak);
		// A backdated tick before the habit existed earns XP but isn't "due".
		if (day >= created && day < archived) onDay?.(day, target > 0, complete);
		if (day === today) {
			now = {
				streak,
				done,
				target,
				reward: habitDayXp(Math.max(1, target), target, complete ? streak : streak + 1),
			};
		}
	}
	return { xp, today: now };
}

const logsByHabit = (logs: HabitLog[]) => {
	const out = new Map<string, Map<number, number>>();
	for (const log of logs) {
		let days = out.get(log.habitId);
		if (!days) out.set(log.habitId, (days = new Map()));
		const day = dayNumber(log.completedAt);
		days.set(day, (days.get(day) ?? 0) + 1);
	}
	return out;
};

/** What a single habit has earned. Banked when the habit is deleted. */
export const xpFromHabit = (habit: Habit, logs: HabitLog[], now = new Date()): number =>
	walkHabit(
		habit,
		logsByHabit(logs.filter((l) => l.habitId === habit.id)).get(habit.id) ?? new Map(),
		dayNumber(now),
	).xp;

export interface GameInput {
	habits: Habit[];
	logs: HabitLog[];
	workouts: { date: Date | string; duration?: number; isCompleted?: boolean }[];
	transactions: { date: string }[];
	/** Quiet sittings (see calmStore). */
	sittings?: { date: string; minutes: number }[];
	/** XP kept from habits that were deleted. */
	bankedXp?: number;
	now?: Date;
}

export interface GameProgress {
	xp: number;
	level: number;
	/** XP earned inside the current level, and what the level takes. */
	into: number;
	need: number;
	stage: (typeof STAGES)[number];
	/** Days with at least one habit or workout done, in a row. Shields cover gaps. */
	streak: number;
	/** Missed days the streak can still survive. */
	shields: number;
	/** Every day (see dayNumber) with a habit or workout done. */
	activeDays: Set<number>;
	todayXp: number;
	perHabit: Map<string, HabitToday>;
	/** 0-100, from the last 30 days. */
	stats: { strength: number; discipline: number; focus: number; wealth: number };
}

/** Shields are worked out from history like everything else, never stored. */
function walkStreak(active: Set<number>, today: number) {
	let streak = 0;
	let shields = 0;
	let first = Infinity;
	for (const day of active) if (day < first) first = day;
	for (let day = first; day <= today; day++) {
		if (active.has(day)) {
			streak++;
			if (streak % SHIELD_EVERY === 0) shields = Math.min(MAX_SHIELDS, shields + 1);
		} else if (day === today) {
			// Today is still open.
		} else if (shields > 0) {
			shields--;
		} else {
			streak = 0;
		}
	}
	return { streak, shields };
}

export function computeProgress({
	habits,
	logs,
	workouts,
	transactions,
	sittings = [],
	bankedXp = 0,
	now = new Date(),
}: GameInput): GameProgress {
	const today = dayNumber(now);
	const byHabit = logsByHabit(logs);
	const due = new Map<number, number>();
	const finished = new Map<number, number>();
	const active = new Set<number>();
	const perHabit = new Map<string, HabitToday>();
	const bump = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1);

	let xp = bankedXp;
	for (const habit of habits) {
		const totals = walkHabit(habit, byHabit.get(habit.id) ?? new Map(), today, (day, isDue, complete) => {
			if (complete) active.add(day);
			if (!isDue) return;
			bump(due, day);
			if (complete) bump(finished, day);
		});
		xp += totals.xp;
		perHabit.set(habit.id, totals.today);
	}

	let fullDays30 = 0;
	let dueDays30 = 0;
	let due30 = 0;
	let finished30 = 0;
	for (const [day, count] of due) {
		const got = finished.get(day) ?? 0;
		if (count >= 2 && got === count) xp += XP.fullBloom;
		if (day > today - 30) {
			due30 += count;
			finished30 += got;
			// Today isn't over, so it can only help.
			if (day !== today || got === count) {
				dueDays30++;
				if (got === count) fullDays30++;
			}
		}
	}

	const workoutsOn = new Map<number, number>();
	let workouts30 = 0;
	for (const w of workouts) {
		if (w.isCompleted === false) continue;
		const day = dayNumber(w.date);
		if (day > today) continue;
		active.add(day);
		if (day > today - 30) workouts30++;
		bump(workoutsOn, day);
		if (workoutsOn.get(day)! > XP.workoutsPerDay) continue;
		xp += XP.workout + Math.min(XP.maxWorkoutMinutes, Math.max(0, Math.round(w.duration ?? 0)));
	}

	// `date` is a local "YYYY-MM-DD"; new Date() would read it as UTC midnight.
	const moneyDays = new Set<number>();
	for (const t of transactions) {
		const [y, m, d] = String(t.date).slice(0, 10).split("-").map(Number);
		if (!y || !m || !d) continue;
		const day = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
		if (day <= today) moneyDays.add(day);
	}
	xp += moneyDays.size * XP.moneyDay;
	let money30 = 0;
	for (const day of moneyDays) if (day > today - 30) money30++;

	// Quiet time earns XP but isn't part of the streak: it lives on one phone only.
	const quiet = new Map<number, number>();
	for (const s of sittings) {
		const day = dayNumber(s.date);
		if (day <= today) quiet.set(day, (quiet.get(day) ?? 0) + Math.max(0, s.minutes));
	}
	for (const minutes of quiet.values()) xp += calmXp(minutes);

	const { streak, shields } = walkStreak(active, today);

	let todayXp = 0;
	for (const h of habits) {
		const t = perHabit.get(h.id)!;
		todayXp += habitDayXp(t.done, t.target, t.streak);
	}

	const { level, into, need } = levelFor(xp);
	const pct = (n: number, of: number) => (of > 0 ? Math.min(100, Math.round((100 * n) / of)) : 0);
	return {
		xp,
		level,
		into,
		need,
		stage: stageFor(level),
		streak,
		shields,
		activeDays: active,
		todayXp,
		perHabit,
		stats: {
			strength: pct(workouts30, 12),
			discipline: pct(finished30, due30),
			focus: pct(fullDays30, dueDays30),
			wealth: pct(money30, 20),
		},
	};
}
