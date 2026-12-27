// Data and drawing for the You, Lotus, Water, Train and Calm widgets.
import { supabase } from "@/src/config/supabase";
import { useCalmStore } from "@/src/context/calmStore";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useGameStore } from "@/src/context/gameStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useNutritionStore } from "@/src/context/nutritionStoreDB";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { computeProgress, dayNumber } from "@/src/services/game/xp";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import type { WidgetHabit } from "../TodayHabitsWidget";
import type { WidgetColors } from "../widgetTheme";
import { CALM_WIDGET, CalmWidget, GameSnapshot, LOTUS_WIDGET, LotusWidget, TRAIN_WIDGET, TrainWidget, WATER_WIDGET, WaterWidget, YOU_WIDGET, YouWidget } from "./BloomWidgets";

const KEY = "widget:game";
export const GAME_WIDGETS = [YOU_WIDGET, LOTUS_WIDGET, WATER_WIDGET, TRAIN_WIDGET, CALM_WIDGET];

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const EMPTY: Omit<GameSnapshot, "date"> = {
	signedIn: false,
	level: 1,
	stage: "Drifter",
	stageId: 1,
	into: 0,
	need: 100,
	streak: 0,
	week: [0, 0, 0, 0, 0, 0, 0],
	workouts: 0,
	water: 0,
	waterGoal: 0,
	calm: 0,
};

/** The saved snapshot, moved on to today if it's from an earlier day. */
export async function readGameSnapshot(): Promise<GameSnapshot> {
	const date = localDay();
	try {
		const raw = await AsyncStorage.getItem(KEY);
		if (raw) {
			const snap = { ...EMPTY, ...JSON.parse(raw) } as GameSnapshot;
			if (snap.date === date) return snap;
			const days = Math.min(7, Math.max(1, dayNumber(`${date}T12:00:00`) - dayNumber(`${snap.date}T12:00:00`)));
			const week = [...snap.week.slice(days), ...Array(days).fill(0)];
			return { ...snap, date, week, workouts: week.some(Boolean) ? snap.workouts : 0, water: 0, calm: 0 };
		}
	} catch {
		// Start again from nothing.
	}
	return { ...EMPTY, date };
}

export const writeGameSnapshot = (snap: GameSnapshot) => AsyncStorage.setItem(KEY, JSON.stringify(snap));

/**
 * Today's water. The Food screen loads its store only when opened, so ask the
 * server until then. The goal needs the whole store, so that's loaded once.
 */
async function waterToday(userId: string, last: GameSnapshot) {
	if (!last.waterGoal) await useNutritionStore.getState().initialize(userId);
	const store = useNutritionStore.getState();
	if (store.userId === userId && !store.isLoading) {
		const s = store.getDailySummary(new Date());
		return { water: s.totalWater, waterGoal: s.waterGoal };
	}
	const start = new Date();
	start.setHours(0, 0, 0, 0);
	const { data, error } = await (supabase as any).from("hydration_logs").select("amount_ml").eq("user_id", userId).gte("timestamp", start.toISOString());
	if (error || !data) return { water: last.water, waterGoal: last.waterGoal };
	return { water: data.reduce((n: number, r: { amount_ml: number }) => n + Number(r.amount_ml || 0), 0), waterGoal: last.waterGoal };
}

/** Null while something XP is made of is still loading: better the old numbers than wrong ones. */
export async function buildGameSnapshot(): Promise<GameSnapshot | null> {
	const { habits, logs, userId, hasLoaded } = useHabitStore.getState();
	const date = localDay();
	if (!userId) return { ...EMPTY, date };
	const { workoutSessions, isLoading } = useWorkoutStore.getState();
	const { transactions, lastLoadedAt } = useFinanceStore.getState();
	if (!hasLoaded || isLoading || lastLoadedAt === null) return null;

	const last = await readGameSnapshot();
	const player = useGameStore.getState().players[userId];
	const sittings = useCalmStore.getState().sittings[userId] ?? [];
	const p = computeProgress({ habits, logs, workouts: workoutSessions, transactions, sittings, bankedXp: player?.bankedXp });
	const today = dayNumber(new Date());
	const week = Array(7).fill(0);
	let workouts = 0;
	for (const w of workoutSessions) {
		const at = dayNumber(w.date) - today + 6;
		if (w.isCompleted === false || at < 0 || at > 6) continue;
		workouts++;
		week[at] += Math.max(1, Math.round(w.duration ?? 0));
	}
	return {
		date,
		signedIn: true,
		level: p.level,
		stage: p.stage.name,
		stageId: p.stage.id,
		character: player?.character,
		into: p.into,
		need: p.need,
		streak: p.streak,
		week,
		workouts,
		...(await waterToday(userId, last)),
		calm: sittings.filter((s) => dayNumber(s.date) === today).reduce((n, s) => n + s.minutes, 0),
	};
}

export function renderGameWidget(name: string, game: GameSnapshot, habits: { signedIn: boolean; habits: WidgetHabit[] }, colors: WidgetColors, size: { width: number; height: number }) {
	switch (name) {
		case YOU_WIDGET:
			return <YouWidget game={game} habits={habits.habits} size={size} />;
		case LOTUS_WIDGET:
			return <LotusWidget {...habits} colors={colors} size={size} />;
		case WATER_WIDGET:
			return <WaterWidget game={game} colors={colors} size={size} />;
		case TRAIN_WIDGET:
			return <TrainWidget game={game} colors={colors} size={size} />;
		default:
			return <CalmWidget game={game} size={size} />;
	}
}
