// The shape of the 66 days: one path up the valley, from the pond to the temple.
import { JOURNEY_DAYS } from "@/src/services/game/quests";

/** Bottom to top on the mountain, listed from the top (scripts/generate-climb.mjs). */
export const STRIPS = [
	require("@/assets/scenes/climb-1.webp"),
	require("@/assets/scenes/climb-2.webp"),
	require("@/assets/scenes/climb-3.webp"),
	require("@/assets/scenes/climb-4.webp"),
];
/** Height of the painting, for a width of 1. */
export const RISE = 3496 / 1024;

export interface Spot {
	x: number;
	y: number;
}

const START = RISE - 0.16;
/** The temple's steps. */
const END = 0.5;
const TURNS = 8;
/** Where the path is after `t` of its way, for a width of 1. */
const along = (t: number): Spot => {
	// It narrows as it nears the temple.
	const reach = 0.36 - 0.12 * t * t;
	return { x: 0.5 + reach * Math.sin(Math.PI * TURNS * t), y: START - (START - END) * t };
};

const STEPS = 4000;
/** 67 places at an even distance: where you begin, then one for each day. `WAY` is how far along each one is. */
const WAY: number[] = [];
export const SPOTS: Spot[] = (() => {
	const steps = STEPS;
	const walked = [0];
	let last = along(0);
	for (let i = 1; i <= steps; i++) {
		const p = along(i / steps);
		walked.push(walked[i - 1] + Math.hypot(p.x - last.x, p.y - last.y));
		last = p;
	}
	const out: Spot[] = [];
	for (let day = 0, i = 0; day <= JOURNEY_DAYS; day++) {
		while (i < steps && walked[i] < (walked[steps] * day) / JOURNEY_DAYS) i++;
		WAY.push(i / steps);
		out.push(along(i / steps));
	}
	return out;
})();

/** The path between two days, as a line for `width`. */
export function trail(from: number, to: number, width: number) {
	const [a, b] = [WAY[from], WAY[to]];
	const n = Math.max(1, Math.round((b - a) * 260));
	let d = "";
	for (let i = 0; i <= n; i++) {
		const p = along(a + ((b - a) * i) / n);
		d += `${i ? "L" : "M"}${(p.x * width).toFixed(1)} ${(p.y * width).toFixed(1)}`;
	}
	return d;
}

/** The places on the way, by how high they begin. */
const PLACES = [
	{ above: 0.98, name: "Near the summit" },
	{ above: 1.68, name: "In the bamboo" },
	{ above: 2.55, name: "By the bridge" },
	{ above: RISE, name: "At the lotus pond" },
];
export const placeOf = (days: number) => (days >= JOURNEY_DAYS ? "At the temple" : PLACES.find((p) => SPOTS[days].y <= p.above)!.name);

export const MARKS = [
	{ day: 7, name: "one week" },
	{ day: 21, name: "three weeks" },
	{ day: 40, name: "day 40" },
	{ day: JOURNEY_DAYS, name: "the temple" },
];
export const nextMark = (days: number) => MARKS.find((m) => m.day > days);

const at = (cx: number, cy: number, r: number, angle: number) => `${(cx + r * Math.sin(angle)).toFixed(1)} ${(cy - r * Math.cos(angle)).toFixed(1)}`;

/** A ring of petals seen from above, as one path. */
export function petals(cx: number, cy: number, long: number, count: number, turn: number, wide = 0.62) {
	let d = "";
	for (let i = 0; i < count; i++) {
		const a = turn + (2 * Math.PI * i) / count;
		d += `M${at(cx, cy, 0, 0)}C${at(cx, cy, long * 0.45, a - wide)} ${at(cx, cy, long * 0.85, a - wide * 0.72)} ${at(cx, cy, long, a)}C${at(cx, cy, long * 0.85, a + wide * 0.72)} ${at(cx, cy, long * 0.45, a + wide)} ${at(cx, cy, 0, 0)}Z`;
	}
	return d;
}

export const oval = (cx: number, cy: number, rx: number, ry = rx) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
