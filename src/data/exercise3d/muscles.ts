import type { MuscleGroup } from "@/src/types/workout";

/** The 3D body's own muscle names, and the app's muscle group for each. */
export const GROUP_OF: Record<string, MuscleGroup> = {
	Chest: "chest",
	"Front Delts": "shoulders",
	"Side Delts": "shoulders",
	"Rear Delts": "shoulders",
	Traps: "traps",
	Biceps: "biceps",
	Triceps: "triceps",
	Forearms: "forearms",
	Core: "abs",
	Obliques: "obliques",
	Quads: "quadriceps",
	Adductors: "legs",
	Abductors: "legs",
	"Hip Flexors": "legs",
	Hamstrings: "hamstrings",
	Glutes: "glutes",
	Calves: "calves",
	Tibialis: "shins",
	Lats: "lats",
	"Upper Back": "back",
	"Lower Back": "lower_back",
	Neck: "traps",
};

export type Heat = Partial<Record<MuscleGroup, number>>;

/** How warm one drawn muscle is. "Legs" and "back" are logged as a whole, so they reach their parts. */
export function heatOf(heat: Heat, muscle: MuscleGroup): number {
	const also: MuscleGroup | null =
		muscle === "quadriceps" || muscle === "hamstrings" ? "legs" : muscle === "lats" ? "back" : null;
	return Math.min(100, Math.max(0, heat[muscle] ?? 0, also ? (heat[also] ?? 0) : 0));
}
