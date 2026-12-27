// The 680 exercises that come with a 3D demonstration (MIT, see
// scripts/exercise3d/LICENSE.txt), in the app's own terms.
import type { Exercise, ExerciseCategory, FitnessLevel, MuscleGroup } from "@/src/types/workout";
import type { TrackingType } from "../exerciseTracking";
import CATALOG from "./catalog.json";
import { GROUP_OF } from "./muscles";

export interface Demo {
	id: string;
	name: string;
	set: string;
	/** The weight in the hands, as the 3D data names it. */
	prop?: string;
	/** `share` is how hard it works, from 0 to 1. The first is the main one. */
	muscles: { name: string; share: number }[];
	mistakes: { id: string; label: string; region: string }[];
}

/** The app's first exercises keep their ids, so plans and history still match. */
const DEMO_OF: Record<string, string> = {
	ex_bench_press: "barbell-bench-press",
	ex_incline_bench: "dumbbell-incline-bench-press",
	ex_dumbbell_flyes: "dumbbell-chest-fly",
	ex_pushups: "push-up",
	ex_cable_crossover: "cable-pec-fly",
	ex_deadlift: "barbell-deadlift",
	ex_pullups: "pull-ups",
	ex_barbell_row: "barbell-bent-over-row",
	ex_lat_pulldown: "lat-pulldown",
	ex_seated_row: "machine-seated-cable-row",
	ex_overhead_press: "barbell-overhead-press",
	ex_lateral_raises: "dumbbell-lateral-raise",
	ex_face_pulls: "cable-rope-face-pulls",
	ex_barbell_curl: "barbell-curl",
	ex_hammer_curl: "dumbbell-hammer-curl",
	ex_tricep_pushdown: "cable-bar-pushdown",
	ex_skull_crushers: "ez-bar-skullcrusher",
	ex_barbell_squat: "barbell-squat",
	ex_leg_press: "machine-leg-press",
	ex_lunges: "dumbbell-walking-lunges",
	ex_romanian_deadlift: "barbell-romanian-deadlift",
	ex_leg_curl: "lying-leg-curl",
	ex_leg_extension: "machine-leg-extension",
	ex_calf_raises: "standing-calf-raise-machine",
	ex_plank: "front-plank-on-elbows",
	ex_crunches: "crunches",
	ex_russian_twist: "dumbbell-russian-twist",
	ex_hanging_leg_raise: "hanging-leg-raise",
	ex_running: "long-run",
	ex_cycling: "steady-state-ride",
	ex_rowing: "steady-state-rowing-machine",
	ex_jump_rope: "jump-rope",
	ex_burpees: "burpee",
	ex_cat_cow: "cat-camel",
	ex_high_knees: "high-knees-running",
	ex_jumping_jacks: "jumping-jack",
	ex_mountain_climbers: "mountain-climber",
	ex_box_jumps: "box-jump",
	ex_stair_climbing: "stair-climber",
	ex_battle_ropes: "battle-ropes",
	ex_elliptical: "elliptical",
	ex_swimming: "freestyle-swim",
	ex_skipping: "skater-bound",
	ex_sprint_intervals: "running-intervals",
	ex_prone_press_up: "prone-press-up-spinal-extension",
	ex_bird_dog: "bird-dog",
	ex_dead_bug: "dead-bug",
	ex_glute_bridge: "glute-bridge",
	ex_tibialis_raise: "tibialis-raise",
	ex_bent_knee_calf_raise: "bent-knee-soleus-raise",
	ex_single_leg_calf_raise: "single-leg-standing-calf-raise",
	ex_eccentric_heel_drop: "eccentric-calf-lowers",
	ex_copenhagen_plank: "copenhagen-plank",
	ex_single_leg_rdl: "single-legged-romanian-deadlifts",
	ex_step_up: "bodyweight-step-up",
	ex_lateral_band_walk: "banded-monster-walk",
	ex_pogo_hops: "pogo-hops",
	ex_ankle_knee_to_wall: "knee-to-wall-ankle-dorsiflexion-test",
	ex_leg_swings: "leg-swings-front-to-back",
	ex_single_leg_balance: "single-leg-balance",
};

const PREFIX = "ex3d_";
const demos = new Map((CATALOG as Demo[]).map((d) => [d.id, d]));

/** The 3D demonstration of an exercise, if it has one. */
export const getDemo = (exerciseId: string): Demo | undefined =>
	demos.get(DEMO_OF[exerciseId] ?? (exerciseId.startsWith(PREFIX) ? exerciseId.slice(PREFIX.length) : ""));

const EQUIPMENT: [RegExp, string][] = [
	[/smith-machine/, "smith machine"],
	[/suspension/, "suspension straps"],
	[/trap-bar/, "trap bar"],
	[/ez-bar/, "ez bar"],
	[/landmine|meadows/, "landmine"],
	[/kettlebell/, "kettlebell"],
	[/dumbbell|arnold-press|zottman|cuban-press|tate-press|spider-curl|cross-body-hammer|alternating-hammer|goblet-squat|man-maker|devil-press|^floor-press$|incline-lateral-raise|lying-single-arm-lateral|front-raise-and-pullover|single-arm-tricep-extension|lateral-raise-to-front/, "dumbbells"],
	[/barbell|clean|snatch|push-jerk|split-jerk|bradford|z-press|behind-the-neck|good-mornings|yates|pendlay|seal-row|jm-press|zercher|front-squat$|pause-squat|sumo-deadlift$|deficit-deadlift|b-stance-hip-thrust/, "barbell"],
	[/cable|pallof|face-pull|pushdown|pulldown|bayesian|high-fly|low-fly|seated-row|mid-row/, "cable machine"],
	[/machine|lever|hammer-strength|selectorized|pec-deck|pendulum|hack-squat|leg-press|(seated|lying)-leg-curl|calf-press|t-bar-row/, "machine"],
	[/(^|-)band(ed|s)?(-|$)/, "resistance band"],
	[/^plate-/, "weight plate"],
	[/stability-ball/, "stability ball"],
	[/medicine-ball|wall-ball/, "medicine ball"],
	[/pull-up|chin-up|(dead|towel)-hang|hanging|muscle-up|toes-to-bar/, "pull-up bar"],
	[/dip|parallel-bar|captains-chair/, "parallel bars"],
	[/backpack/, "backpack"],
	[/towel/, "towel"],
	[/slider/, "sliders"],
	[/foam-roller/, "foam roller"],
	[/broomstick/, "stick"],
	[/(^|-)box(es)?(-|$)|step-up|step-down/, "box or step"],
	[/bench|bulgarian|back-extension|roman-chair|decline|incline/, "bench"],
	[/treadmill/, "treadmill"],
	[/cycling|ride$/, "bike"],
	[/assault-bike/, "air bike"],
	[/rowing/, "rowing machine"],
	[/swim/, "pool"],
	[/battle-ropes/, "battle ropes"],
	[/jump-rope/, "jump rope"],
	[/sled/, "sled"],
	[/elliptical|arc-trainer|stair-climber|versaclimber|ski-erg/, "cardio machine"],
	[/wrist-roller/, "wrist roller"],
];

const SPECIFIC = /^(smith machine|ez bar|trap bar|landmine|suspension straps|machine)$/;

const LOADS = new Set(["dumbbells", "barbell", "cable machine", "machine", "kettlebell"]);
const HELD: [RegExp, string][] = [
	[/^trapbar/, "trap bar"],
	[/^ez/, "ez bar"],
	[/^(bar|cambered)/, "barbell"],
	[/dumbbell/, "dumbbells"],
	[/kettlebell|swing-bell/, "kettlebell"],
	[/^medball/, "medicine ball"],
	[/^plate|pinch-plate/, "weight plate"],
	[/^cable/, "cable machine"],
];

/** What neither says. */
const KNOWN: Record<string, string[]> = {
	"belt-squat": ["weight belt"],
	"weighted-pull-ups": ["pull-up bar", "weight belt"],
	"weighted-parallel-bar-straight-leg-raise": ["parallel bars", "weight belt"],
	"machine-dips": ["machine"],
	"bench-dips": ["bench"],
	"machine-cable-v-bar-push-downs": ["cable machine"],
	"incline-treadmill-walk": ["treadmill"],
	"band-high-face-pull": ["resistance band"],
	"band-seated-pulldown": ["resistance band"],
	"band-kneeling-pulldown": ["resistance band"],
};

function equipmentFor(d: Demo): string[] {
	if (KNOWN[d.id]) return KNOWN[d.id];
	if (d.set === "p_straps") return ["suspension straps"];
	const found = EQUIPMENT.filter(([test]) => test.test(d.id)).map(([, name]) => name);
	// "Smith machine bench press" is one thing, not a barbell and a machine too.
	if (found.includes("machine")) return [found.includes("smith machine") ? "smith machine" : "machine"];
	// What the hands hold settles it: the name often leaves it out.
	const held = HELD.find(([test]) => test.test(d.prop ?? ""))?.[1];
	if (held && !found.some((f) => SPECIFIC.test(f))) return [held, ...found.filter((f) => !LOADS.has(f))];
	const exact = found.find((f) => SPECIFIC.test(f));
	let load = false;
	return found.filter((f) => {
		if (exact && LOADS.has(f) && f !== exact) return false;
		if (!LOADS.has(f)) return true;
		if (load) return false;
		return (load = true);
	});
}

const LOADED = /dumbbells|barbell|kettlebell|machine|ez bar|trap bar|landmine|weight plate|weight belt|backpack|medicine ball|sled/;
const HOLD = /(^|-)(hold|plank|dead-hang|towel-hang|stretch|isometric)(-|$)|wall-sit|carry|balance$|plate-pinch|opening-stretch|flexion-hold|bear-crawl|curls$/;
const JUMP = /jump|bound|(^|-)hops?(-|$)|landing|plyometric|depth/;
const DISTANCE = /run$|walk$|ride$|cycling-(warmup|cooldown|indoor)|indoor-cycling|rowing-machine|swim$|hiking|ski-erg|elliptical|cooldown|warmup/;
const HARD = /pistol|muscle-up|dragon-flag|l-sit|archer|nordic|snatch|jerk|clean|turkish|windmill|sissy|toes-to-bar|copenhagen|man-maker|devil|plyometric|overhead-squat|single-leg-barbell|butterfly|atomic|jefferson|zercher|body-saw|weighted-p/;
const EASY = /machine|seated|assisted|knee-push-ups|incline-push-up|bodyweight-squat|box-squat|glute-bridge|wall-sit|warmup|cooldown|walk$|stretch|band-|crunches|step-up|calf-raise|curl$|pushdown|raise$|elliptical/;

function describe(d: Demo): Omit<Exercise, "id" | "name" | "targetMuscles"> & { tracking: TrackingType } {
	const equipment = equipmentFor(d);
	const loaded = LOADED.test(equipment.join()) || equipment.includes("cable machine");
	const category: ExerciseCategory =
		d.set === "r_cardio"
			? "cardio"
			: d.set === "q_mobility"
				? "flexibility"
				: d.set === "n_power" && /burpee|squat-thrusts|jumping-jack|jump-rope|man-maker|devil/.test(d.id)
					? "hiit"
					: JUMP.test(d.id)
						? "plyometrics"
						: loaded || equipment.includes("resistance band")
							? "strength"
							: "calisthenics";
	const tracking: TrackingType =
		category === "cardio"
			? DISTANCE.test(d.id)
				? "distance_time"
				: "time"
			: HOLD.test(d.id) && !/dumbbell-curl|backpack/.test(d.id)
				? "time"
				: loaded
					? "weight_reps"
					: "reps";
	const difficulty: FitnessLevel = HARD.test(d.id) ? "advanced" : EASY.test(d.id) ? "beginner" : "intermediate";

	const primary: MuscleGroup[] = [];
	const secondary: MuscleGroup[] = [];
	for (const m of d.muscles) {
		const group = GROUP_OF[m.name];
		if (!group || primary.includes(group) || secondary.includes(group)) continue;
		(m.share >= 0.8 || primary.length === 0 ? primary : secondary).push(group);
	}
	const names = (list: Demo["muscles"]) =>
		list
			.map((m) => m.name.toLowerCase())
			.join(", ")
			.replace(/, ([^,]*)$/, " and $1");
	const main = d.muscles.filter((m, i) => i === 0 || m.share >= 0.8);
	const rest = d.muscles.filter((m) => !main.includes(m));
	return {
		category,
		tracking,
		difficulty,
		equipment,
		primaryMuscles: primary,
		secondaryMuscles: secondary,
		description: `Works the ${names(main)}${rest.length ? `, with help from the ${names(rest)}` : ""}.`,
		instructions: [],
		tips: [],
		isCustom: false,
	};
}

const taken = new Set(Object.values(DEMO_OF));
const built = (CATALOG as Demo[])
	.filter((d) => !taken.has(d.id))
	.map((d) => ({ id: PREFIX + d.id, name: d.name, ...describe(d) }));

/** Every demonstration that wasn't already one of the app's exercises. */
export const DEMO_EXERCISES: Omit<Exercise, "targetMuscles">[] = built.map(({ tracking, ...e }) => e);

export const DEMO_TRACKING: Record<string, TrackingType> = Object.fromEntries(built.map((e) => [e.id, e.tracking]));
