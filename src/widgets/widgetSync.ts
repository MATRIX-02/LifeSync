// Keeps the home screen widgets in step with the app.
//
// Widgets render in a headless JS task that may run with LifeSync closed, when
// the stores are empty. So the app writes a small snapshot per widget to
// AsyncStorage whenever its data (or the theme) changes, and the widget task
// renders from those. Snapshots from an earlier day are adjusted on read (no
// habits done, nothing spent today) until the app next opens.
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect } from "react";
import { Platform } from "react-native";
import LifeSyncDay from "@/modules/lifesync-day";
import { supabaseDirect } from "../config/supabase";
import { useFinanceCategoryStore } from "../context/financeCategoryStore";
import { useFinanceStore } from "../context/financeStoreDB";
import { useHabitStore } from "../context/habitStoreDB";
import { placesFor } from "../data/habitPlaces";
import type { Theme } from "../context/themeContext";
import { useCalmStore } from "../context/calmStore";
import { useGameStore, useIsBloom } from "../context/gameStore";
import { useNutritionStore } from "../context/nutritionStoreDB";
import { useWorkoutStore } from "../context/workoutStoreDB";
import { BloomHabitsWidget, BloomMoneyWidget } from "./bloom/BloomWidgets";
import { buildGameSnapshot, GAME_WIDGETS, readGameSnapshot, renderGameWidget, writeGameSnapshot } from "./bloom/gameWidgets";
import { FINANCE_WIDGET, FinanceSnapshot, FinanceWidget } from "./FinanceWidget";
import { TODAY_HABITS_WIDGET, TodayHabitsWidget, WidgetHabit } from "./TodayHabitsWidget";
import { readWidgetColors, WidgetColors, widgetColorsFromTheme, writeWidgetColors } from "./widgetTheme";

const HABITS_KEY = "widget:today-habits";
const FINANCE_KEY = "widget:finance";

export interface HabitSnapshot {
	date: string; // YYYY-MM-DD, local
	signedIn: boolean;
	habits: WidgetHabit[];
	/** The next days by date: not every habit is due every day. */
	ahead?: Record<string, WidgetHabit[]>;
}

export const todayKey = (d = new Date()) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

async function readJson<T>(key: string): Promise<T | null> {
	try {
		const raw = await AsyncStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		return null;
	}
}

// ============== HABITS ==============

export async function readHabitSnapshot(): Promise<HabitSnapshot> {
	const snap = await readJson<HabitSnapshot>(HABITS_KEY);
	if (!snap) return { date: todayKey(), signedIn: false, habits: [] };
	if (snap.date === todayKey()) return snap;
	return { ...snap, date: todayKey(), habits: snap.ahead?.[todayKey()] ?? snap.habits.map((h) => ({ ...h, done: 0 })) };
}

export const writeHabitSnapshot = (snap: HabitSnapshot) => AsyncStorage.setItem(HABITS_KEY, JSON.stringify(snap));

/** Today's due habits, from the loaded store. */
export function buildHabitSnapshot(): HabitSnapshot {
	const store = useHabitStore.getState();
	const active = store.getActiveHabits();
	const places = placesFor(active);
	const due = (day: Date) =>
		active
			.filter((h) => store.isHabitActiveOnDate(h.id, day))
			.map((h) => {
				const { done, target } = store.getProgressForDate(h.id, day);
				const at = h.notificationEnabled ? h.notificationTime : undefined;
				return { id: h.id, name: h.name, color: h.color, done, target: Math.max(1, target), at, art: `place:${places.get(h.id)}` };
			});
	const ahead: Record<string, WidgetHabit[]> = {};
	for (const n of [1, 2]) {
		const day = new Date();
		day.setDate(day.getDate() + n);
		ahead[todayKey(day)] = due(day);
	}
	return { date: todayKey(), signedIn: !!store.userId, habits: due(new Date()), ahead };
}

export const renderHabitWidget = (snap: HabitSnapshot, colors: WidgetColors, width: number) =>
	colors.bloom
		? React.createElement(BloomHabitsWidget, { habits: snap.habits, signedIn: snap.signedIn, colors })
		: React.createElement(TodayHabitsWidget, { habits: snap.habits, signedIn: snap.signedIn, colors, width });

// ============== FINANCE ==============

const monthName = (d = new Date()) => d.toLocaleDateString("en-US", { month: "long" });

export async function readFinanceSnapshot(): Promise<FinanceSnapshot> {
	const snap = await readJson<FinanceSnapshot>(FINANCE_KEY);
	if (!snap) {
		return {
			date: todayKey(),
			month: monthName(),
			signedIn: false,
			currency: "₹",
			monthSpent: 0,
			monthIncome: 0,
			todaySpent: 0,
			recent: [],
		};
	}
	if (snap.date === todayKey()) return snap;
	const newMonth = snap.date.slice(0, 7) !== todayKey().slice(0, 7);
	return {
		...snap,
		date: todayKey(),
		todaySpent: 0,
		...(newMonth ? { month: monthName(), monthSpent: 0, monthIncome: 0 } : null),
	};
}

const humanize = (key: string) => key.replace(/^custom_/, "").replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function buildFinanceSnapshot(): FinanceSnapshot {
	const store = useFinanceStore.getState();
	const categories = useFinanceCategoryStore.getState().rows;
	const categoryName = (key: string) => categories.find((c) => c.key === key)?.name ?? humanize(key);
	const today = todayKey();
	const month = today.slice(0, 7);
	// Transaction dates are ISO strings or YYYY-MM-DD; compare by local day.
	const dayOf = (iso: string) => (iso.length <= 10 ? iso : todayKey(new Date(iso)));

	let monthSpent = 0;
	let monthIncome = 0;
	let todaySpent = 0;
	for (const t of store.transactions) {
		const day = dayOf(t.date);
		if (day.slice(0, 7) !== month) continue;
		if (t.type === "expense") {
			monthSpent += t.amount;
			if (day === today) todaySpent += t.amount;
		} else if (t.type === "income") {
			monthIncome += t.amount;
		}
	}

	const recent = [...store.transactions]
		.sort((a, b) => `${b.date} ${b.time ?? ""}`.localeCompare(`${a.date} ${a.time ?? ""}`))
		.slice(0, 20)
		.map((t) => {
			const d = new Date(dayOf(t.date) + "T12:00:00");
			const when = dayOf(t.date) === today ? "Today" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
			const label = t.type === "transfer" ? "Transfer" : categoryName(t.category);
			return {
				id: t.id,
				title: t.description?.trim() || label,
				subtitle: t.description?.trim() ? `${label} · ${when}` : when,
				amount: t.amount,
				type: t.type,
			};
		});

	return {
		date: today,
		month: monthName(),
		signedIn: !!store.userId,
		currency: store.currency || "₹",
		monthSpent,
		monthIncome,
		todaySpent,
		recent,
	};
}

export const renderFinanceWidget = (snap: FinanceSnapshot, colors: WidgetColors, size: { width: number; height: number }) =>
	colors.bloom
		? React.createElement(BloomMoneyWidget, { data: snap, colors, size })
		: React.createElement(FinanceWidget, { data: snap, colors });

// ============== REDRAW ==============

async function redraw(widgetName: string, render: (info: { width: number; height: number }) => React.JSX.Element) {
	if (Platform.OS !== "android") return;
	try {
		const { requestWidgetUpdate } = require("react-native-android-widget");
		await requestWidgetUpdate({ widgetName, renderWidget: render, widgetNotFound: () => undefined });
	} catch {
		// Native module missing (older build) - nothing to update.
	}
}

/** iPhone's widgets draw themselves (HomeWidgets.swift) from what the app leaves for them. */
async function saveIphoneWidgets() {
	if (!LifeSyncDay?.setWidgets) return;
	const [habits, money, colors] = await Promise.all([readHabitSnapshot(), readFinanceSnapshot(), readWidgetColors()]);
	const slim = (list: WidgetHabit[]) => list.map(({ id, name, color, done, target }) => ({ id, name, color, done, target }));
	LifeSyncDay.setWidgets(
		JSON.stringify({
			date: habits.date,
			signedIn: habits.signedIn,
			habits: slim(habits.habits),
			ahead: Object.fromEntries(Object.entries(habits.ahead ?? {}).map(([day, list]) => [day, slim(list)])),
			money: money.signedIn ? { month: money.month, currency: money.currency, spent: money.monthSpent, income: money.monthIncome, today: money.todaySpent } : undefined,
			colors: Object.fromEntries(Object.entries(colors).filter(([, c]) => typeof c === "string")),
		}),
	);
}

export async function refreshHabitWidget(snap?: HabitSnapshot, colors?: WidgetColors) {
	if (Platform.OS === "ios") return saveIphoneWidgets();
	const s = snap ?? (await readHabitSnapshot());
	const c = colors ?? (await readWidgetColors());
	await redraw(TODAY_HABITS_WIDGET, (info) => renderHabitWidget(s, c, info.width));
}

export async function refreshFinanceWidget(snap?: FinanceSnapshot, colors?: WidgetColors) {
	if (Platform.OS === "ios") return saveIphoneWidgets();
	const s = snap ?? (await readFinanceSnapshot());
	const c = colors ?? (await readWidgetColors());
	await redraw(FINANCE_WIDGET, (info) => renderFinanceWidget(s, c, info));
}

/** Redraws You, Lotus, Water, Train and Calm from what's saved. */
export async function refreshGameWidgets(colors?: WidgetColors) {
	const [game, habits, c] = await Promise.all([readGameSnapshot(), readHabitSnapshot(), colors ?? readWidgetColors()]);
	for (const name of GAME_WIDGETS) await redraw(name, (info) => renderGameWidget(name, game, habits, c, info));
}

/** No user in the store means signed out only when there's no session: at launch it means "not loaded yet". */
async function isSigningIn(userId: string | null | undefined) {
	if (userId) return false;
	const saved = await supabaseDirect.auth.getSession().catch(() => null);
	return !!saved?.data.session;
}

/** Calls fn at most once per `ms`, after the last call. */
function debounce(fn: () => void, ms: number) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const run = () => {
		clearTimeout(timer);
		timer = setTimeout(fn, ms);
	};
	run.cancel = () => clearTimeout(timer);
	return run;
}

/** Mounted once in the root layout: mirrors data and theme changes to the widgets. */
export function useWidgetSync(theme: Theme): void {
	const colors = widgetColorsFromTheme(theme, useIsBloom());
	const colorKey = Object.values(colors).join();

	useEffect(() => {
		if (Platform.OS !== "android" && !LifeSyncDay?.setWidgets) return;
		void writeWidgetColors(colors);

		const syncHabits = debounce(async () => {
			const store = useHabitStore.getState();
			// Before the first load an empty list means "not loaded", not "no habits".
			if (store.userId && !store.hasLoaded) return;
			if (await isSigningIn(store.userId)) return;
			const snap = buildHabitSnapshot();
			await writeHabitSnapshot(snap);
			await refreshHabitWidget(snap, colors);
		}, 500);

		const syncFinance = debounce(async () => {
			const store = useFinanceStore.getState();
			if (store.userId && store.isLoading) return;
			if (await isSigningIn(store.userId)) return;
			const snap = buildFinanceSnapshot();
			await AsyncStorage.setItem(FINANCE_KEY, JSON.stringify(snap));
			await refreshFinanceWidget(snap, colors);
		}, 500);

		// Later than the other two: it shows the habits they have just saved.
		const syncGame = debounce(async () => {
			const snap = await buildGameSnapshot().catch(() => null);
			if (!snap) return;
			await writeGameSnapshot(snap);
			await refreshGameWidgets(colors);
		}, 1200);

		syncHabits();
		syncFinance();
		syncGame();
		const unsubGame = [
			useHabitStore.subscribe((s, p) => {
				if (s.habits !== p.habits || s.logs !== p.logs || s.hasLoaded !== p.hasLoaded) syncGame();
			}),
			useWorkoutStore.subscribe((s, p) => {
				if (s.workoutSessions !== p.workoutSessions || s.isLoading !== p.isLoading) syncGame();
			}),
			useFinanceStore.subscribe((s, p) => {
				if (s.transactions !== p.transactions || s.lastLoadedAt !== p.lastLoadedAt) syncGame();
			}),
			useNutritionStore.subscribe((s, p) => {
				if (s.hydrationLogs !== p.hydrationLogs || s.nutritionProfile !== p.nutritionProfile) syncGame();
			}),
			useGameStore.subscribe((s, p) => {
				if (s.players !== p.players) syncGame();
			}),
			useCalmStore.subscribe((s, p) => {
				if (s.sittings !== p.sittings) syncGame();
			}),
		];
		const unsubHabits = useHabitStore.subscribe((s, p) => {
			if (s.habits !== p.habits || s.logs !== p.logs || s.userId !== p.userId || s.hasLoaded !== p.hasLoaded) {
				syncHabits();
			}
		});
		const unsubFinance = useFinanceStore.subscribe((s, p) => {
			if (
				s.transactions !== p.transactions ||
				s.currency !== p.currency ||
				s.userId !== p.userId ||
				s.isLoading !== p.isLoading
			) {
				syncFinance();
			}
		});
		const unsubCategories = useFinanceCategoryStore.subscribe((s, p) => {
			if (s.rows !== p.rows) syncFinance();
		});
		return () => {
			syncHabits.cancel();
			syncFinance.cancel();
			syncGame.cancel();
			for (const off of unsubGame) off();
			unsubHabits();
			unsubFinance();
			unsubCategories();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [colorKey]);
}
