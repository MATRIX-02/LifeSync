// Full-screen moments: one short animation for each thing worth noticing.
import type { MuscleGroup } from "@/src/types/workout";
import { create } from "zustand";

export type Moment =
	| { kind: "bloom"; colors: string[]; xp: number }
	| { kind: "workout"; name: string; minutes: number; sets: number; volume: string | null; heat: Partial<Record<MuscleGroup, number>>; xp: number }
	| { kind: "income"; amount: string; line: string }
	| { kind: "over"; title: string; line: string; tip: string }
	| { kind: "near"; title: string; line: string; tip: string }
	| { kind: "spent"; line: string };

interface MomentState {
	current: (Moment & { id: number }) | null;
	show: (moment: Moment) => void;
	clear: () => void;
}

let next = 1;

export const useMoments = create<MomentState>((set) => ({
	current: null,
	show: (moment) => set({ current: { ...moment, id: next++ } }),
	clear: () => set({ current: null }),
}));
