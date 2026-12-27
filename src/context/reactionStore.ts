// How the character feels about what just happened. Every character on screen
// listens; when none is in view, CharacterPeek brings one up.
import { useGameStore } from "@/src/context/gameStore";
import { create } from "zustand";

/** From best to worst. `calm` is for things that are neither good nor bad. */
export type Mood = "joy" | "happy" | "calm" | "worry" | "sad";

/** How long each one lasts before the character is itself again. */
export const MOOD_MS: Record<Mood, number> = { joy: 3000, happy: 2200, calm: 1500, worry: 3000, sad: 3200 };

/** XP worth jumping for: a workout, or the habit that finished the day. */
const BIG_XP = 45;
/** The XP for something arrives a moment before or after the thing itself. */
const TOGETHER_MS = 2500;

export interface Reaction {
	id: number;
	mood: Mood;
	/** XP it brought, or took back when negative. */
	xp?: number;
}

interface ReactionState {
	current: Reaction | null;
	/** Standing characters in view right now. */
	inView: number;
}

export const useReactions = create<ReactionState>(() => ({ current: null, inView: 0 }));

let next = 1;
let last = { at: 0, named: false };
let timer: ReturnType<typeof setTimeout> | undefined;

function play(mood: Mood, xp: number | undefined, named: boolean) {
	if (useGameStore.getState().design !== "bloom") return;
	last = { at: Date.now(), named };
	useReactions.setState({ current: { id: next++, mood, xp } });
	clearTimeout(timer);
	timer = setTimeout(() => useReactions.setState({ current: null }), MOOD_MS[mood]);
}

/** React to something that has its own meaning, such as a payment over budget. */
export function react(mood: Mood) {
	const { current } = useReactions.getState();
	// The XP for the same thing may have come first: keep the number, change the face.
	const xp = !last.named && Date.now() - last.at < TOGETHER_MS ? current?.xp : undefined;
	play(mood, xp, true);
}

/** React to XP going up or down. Says nothing about why, so a named reaction wins. */
export function reactToXp(change: number) {
	const { current } = useReactions.getState();
	if (current && last.named && Date.now() - last.at < TOGETHER_MS) {
		useReactions.setState({ current: { ...current, xp: change } });
		return;
	}
	play(change < 0 ? "sad" : change >= BIG_XP ? "joy" : "happy", change, false);
}

/** Call while a standing character is in view; returns the way to take it back. */
export function standInView() {
	useReactions.setState((s) => ({ inView: s.inView + 1 }));
	return () => useReactions.setState((s) => ({ inView: s.inView - 1 }));
}
