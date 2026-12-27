// The quiet practices. All wording is our own.
import type { SceneId } from "@/src/constants/scenes";

export interface Phase {
	word: string;
	seconds: number;
	/** How far open the lotus is at the end of this phase, 0 to 1. */
	open: number;
}

export type PracticeId = "box" | "even" | "sleep478" | "timer" | "scan" | "kind" | "night";

export interface Practice {
	id: PracticeId;
	group: "Breathe" | "Sit";
	name: string;
	line: string;
	about: string;
	icon: string;
	scene: SceneId;
	/** Suggested length in minutes. */
	minutes: number;
	breath?: Phase[];
	/** Shown one after another, spread over the whole sitting. */
	lines?: string[];
}

export const PRACTICES: Practice[] = [
	{
		id: "box",
		group: "Breathe",
		name: "Box breathing",
		line: "Four counts each way. Steadies you",
		about: "In for four, hold for four, out for four, hold for four. Good before something that matters, or in the middle of a loud day.",
		icon: "square-outline",
		scene: "bamboo",
		minutes: 3,
		breath: [
			{ word: "Breathe in", seconds: 4, open: 1 },
			{ word: "Hold", seconds: 4, open: 1 },
			{ word: "Breathe out", seconds: 4, open: 0 },
			{ word: "Rest", seconds: 4, open: 0 },
		],
	},
	{
		id: "even",
		group: "Breathe",
		name: "Even breath",
		line: "Five and a half in, the same out",
		about: "Slow, equal breaths with no holding, about five and a half a minute. The easiest one to start with.",
		icon: "swap-vertical-outline",
		scene: "spring",
		minutes: 5,
		breath: [
			{ word: "Breathe in", seconds: 5.5, open: 1 },
			{ word: "Breathe out", seconds: 5.5, open: 0 },
		],
	},
	{
		id: "sleep478",
		group: "Breathe",
		name: "4, 7, 8",
		line: "A long breath out, for winding down",
		about: "In for four, hold for seven, out for eight. If holding feels tight, breathe normally for a while. Best sitting or lying down.",
		icon: "moon-outline",
		scene: "grove",
		minutes: 3,
		breath: [
			{ word: "Breathe in", seconds: 4, open: 1 },
			{ word: "Hold", seconds: 7, open: 1 },
			{ word: "Breathe out", seconds: 8, open: 0 },
		],
	},
	{
		id: "timer",
		group: "Sit",
		name: "Quiet timer",
		line: "A bowl to begin, a bowl to end",
		about: "No instructions. Sit, breathe, and come back to the breath whenever you notice you've wandered off.",
		icon: "hourglass-outline",
		scene: "spring",
		minutes: 10,
	},
	{
		id: "scan",
		group: "Sit",
		name: "Body scan",
		line: "From your feet to the top of your head",
		about: "A slow walk through the body, one place at a time. You read a line, then close your eyes until the phone buzzes with the next.",
		icon: "body-outline",
		scene: "bamboo",
		minutes: 10,
		lines: [
			"Sit or lie down. Let the floor carry you.",
			"Notice your feet. Warm, cool, heavy, light: whatever is there.",
			"Move up to your calves and knees. Let them be loose.",
			"Your thighs and hips. Feel where they touch the seat.",
			"Your stomach. Let it rise and fall without holding it in.",
			"Your chest. Two or three slow breaths here.",
			"Your hands. Open the fingers a little.",
			"Your arms, up to the shoulders. Let the shoulders drop.",
			"Your neck and throat. Swallow once, then let go.",
			"Your jaw. Teeth apart, tongue resting.",
			"Your eyes and forehead. Smooth them out.",
			"Now the whole body at once, breathing.",
		],
	},
	{
		id: "kind",
		group: "Sit",
		name: "Kind thoughts",
		line: "For you, for them, for everyone",
		about: "You wish people well, starting with yourself. It can feel odd at first. Say the words silently and let them land or not.",
		icon: "heart-outline",
		scene: "spring",
		minutes: 5,
		lines: [
			"Take a breath, and picture yourself as you are today.",
			"May I be well. May I be at ease.",
			"Picture someone who is easy to love.",
			"May you be well. May you be at ease.",
			"Picture someone you pass but don't really know.",
			"May you be well too. May your day be light.",
			"Picture someone you find hard. Only as far as feels all right.",
			"May you be at ease as well.",
			"Now everyone, near and far, all at once.",
			"May we all be well.",
		],
	},
	{
		id: "night",
		group: "Sit",
		name: "Put the day down",
		line: "The last thing before sleep",
		about: "A few lines to close the day. Lie down first, and turn the screen away once you know how it goes.",
		icon: "bed-outline",
		scene: "grove",
		minutes: 10,
		lines: [
			"The day is over. Nothing more is asked of you.",
			"Think of one thing that went well. It can be small.",
			"Think of one thing left undone. It can wait until morning.",
			"Let your weight sink into the bed.",
			"Breathe out for longer than you breathe in.",
			"Let your face go soft.",
			"If a thought comes, let it drift past like a leaf on water.",
			"There is nowhere to be. Rest.",
		],
	},
];

export const LENGTHS = [3, 5, 10, 15, 20] as const;

export const SOUNDS = [
	{ id: "none", label: "Silence", icon: "volume-mute-outline", file: null },
	{ id: "rain", label: "Rain", icon: "rainy-outline", file: require("@/assets/sounds/calm/rain.m4a") },
	{ id: "stream", label: "Stream", icon: "water-outline", file: require("@/assets/sounds/calm/stream.m4a") },
	{ id: "night", label: "Crickets", icon: "moon-outline", file: require("@/assets/sounds/calm/night.m4a") },
	{ id: "hum", label: "Low hum", icon: "pulse-outline", file: require("@/assets/sounds/calm/hum.m4a") },
] as const;
export type SoundId = (typeof SOUNDS)[number]["id"];

/** A sitting ends on a finished breath, so its real length can be a few seconds off. */
export const lengthOf = (p: Practice, minutes: number) => {
	if (!p.breath) return minutes * 60;
	const round = p.breath.reduce((n, b) => n + b.seconds, 0);
	return Math.max(1, Math.round((minutes * 60) / round)) * round;
};

/** Which phase of the breath `seconds` falls in, and how much of it is left. */
export const phaseAt = (breath: Phase[], seconds: number) => {
	const round = breath.reduce((n, b) => n + b.seconds, 0);
	let at = seconds % round;
	for (let i = 0; i < breath.length; i++) {
		if (at < breath[i].seconds) return { index: Math.floor(seconds / round) * breath.length + i, phase: breath[i], left: breath[i].seconds - at };
		at -= breath[i].seconds;
	}
	return { index: Math.floor(seconds / round) * breath.length, phase: breath[0], left: breath[0].seconds };
};
