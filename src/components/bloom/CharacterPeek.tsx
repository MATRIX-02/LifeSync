import { useIsBloom } from "@/src/context/gameStore";
import { useMoments } from "@/src/context/momentStore";
import { reactToXp, useReactions } from "@/src/context/reactionStore";
import { useGameProgress, useGameReady } from "@/src/hooks/useGameProgress";
import { usePathname } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import Animated, { Easing, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { ART_RATIO } from "./CharacterArt";
import { LivingCharacter } from "./LivingCharacter";
import { BAR_HEIGHT, hasBar } from "./world/WorldBar";

const H = 216;
/** The painted lower edge fades out; this much of it stays hidden. */
const SUNK = H * 0.2;

/** Turns every change of XP into a reaction, whatever caused it. Mounted once at the root. */
function useXpReactions() {
	const ready = useGameReady();
	const { xp, userId } = useGameProgress();
	const last = useRef<{ userId: string; xp: number } | null>(null);
	useEffect(() => {
		if (!ready || userId === "local") {
			last.current = null;
			return;
		}
		// Habits and their logs land one after the other; judge once both have.
		const timer = setTimeout(() => {
			const before = last.current;
			last.current = { userId, xp };
			if (before?.userId === userId && before.xp !== xp) reactToXp(xp - before.xp);
		}, 160);
		return () => clearTimeout(timer);
	}, [ready, userId, xp]);
}

/** No character in view? It leans in from below, reacts, and ducks away again. */
export function CharacterPeek() {
	const bloom = useIsBloom();
	useXpReactions();
	const current = useReactions((s) => s.current);
	const inView = useReactions((s) => s.inView > 0);
	// The full-screen moments have their own.
	const covered = useMoments((s) => !!s.current && s.current.kind !== "spent");
	const pathname = usePathname();
	const { character, stage } = useGameProgress();

	// It only comes up as a reaction starts, never halfway through because the page was
	// scrolled, and leaves as soon as a standing one is in view: one is enough.
	const [shown, setShown] = useState<number | null>(null);
	const id = current?.id ?? null;
	const seen = useRef<number | null>(null);
	useEffect(() => {
		if (id === null) return setShown(null);
		if (inView) setShown(null);
		else if (seen.current !== id) setShown(id);
		seen.current = id;
	}, [id, inView]);

	if (!bloom || shown === null || covered) return null;
	return (
		<View style={[styles.window, { bottom: hasBar(pathname) ? BAR_HEIGHT + (initialWindowMetrics?.insets.bottom ?? 0) : 0 }]} pointerEvents="none">
			<Animated.View entering={SlideInDown.duration(300).easing(Easing.out(Easing.back(1.4)))} exiting={SlideOutDown.duration(240)} style={styles.figure}>
				<LivingCharacter character={character.id} stage={stage.id} height={H} badge hop={0.7} />
			</Animated.View>
		</View>
	);
}

const styles = StyleSheet.create({
	// Tall enough for the jump and the XP above the head; cut off at the bar.
	window: { position: "absolute", right: 0, width: H * ART_RATIO + 60, height: H + 80, overflow: "hidden" },
	figure: { position: "absolute", bottom: -SUNK, right: 8 },
});
