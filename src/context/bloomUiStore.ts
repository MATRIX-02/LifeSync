// Short-lived Bloom UI state shared between the bottom bar and the screens.
import type { HabitPreset } from "@/src/data/habitPresets";
import { useEffect, useRef } from "react";
import { create } from "zustand";

/** Something picked from the lotus button that a screen has to open. */
export type Intent = "habit" | "workout" | "meal" | "water" | null;

interface BloomUiState {
	intent: Intent;
	setIntent: (intent: Intent) => void;
	/** A habit suggested somewhere else, to open in the habit form. */
	seed: { preset: HabitPreset; color: string } | null;
	setSeed: (seed: BloomUiState["seed"]) => void;
	/** The money form, opened over any screen. */
	money: "expense" | "income" | null;
	setMoney: (money: "expense" | "income" | null) => void;
	/** Counts taps on the place you're already in. */
	home: { path: string; n: number };
	goHome: (path: string) => void;
}

export const useBloomUi = create<BloomUiState>((set) => ({
	intent: null,
	setIntent: (intent) => set({ intent }),
	seed: null,
	setSeed: (seed) => set({ seed }),
	money: null,
	setMoney: (money) => set({ money }),
	home: { path: "", n: 0 },
	goHome: (path) => set((s) => ({ home: { path, n: s.home.n + 1 } })),
}));

/** Runs when the bar is tapped for the place that's already open. */
export function useGoHome(path: string, run: () => void) {
	const home = useBloomUi((s) => s.home);
	const seen = useRef(home.n);
	useEffect(() => {
		if (home.n === seen.current) return;
		seen.current = home.n;
		if (home.path === path) run();
	});
}
