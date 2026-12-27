import { FACES } from "@/src/constants/characterFaces";
import type { CharacterId } from "@/src/constants/characters";
import type { Mood } from "@/src/context/reactionStore";
import type { StageId } from "@/src/services/game/xp";
import React, { useEffect } from "react";
import { ImageSourcePropType, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

export type Face = Exclude<Mood, "calm"> | "blink";
const FACE_KEYS: Face[] = ["happy", "joy", "worry", "sad", "blink"];

/**
 * The painted expressions, laid over the face. All are mounted, so a change of
 * mood never waits for a picture to load.
 */
export function Faces({ character, stage, width, height, face }: { character: CharacterId; stage: StageId; width: number; height: number; face: Face | null }) {
	const set = FACES[character]?.[stage];
	if (!set) return null;
	const [x, y, w, h] = set.box;
	return (
		<View style={{ position: "absolute", left: x * width, top: y * height, width: w * width, height: h * height }} pointerEvents="none">
			{FACE_KEYS.map((k) => (
				<Expression key={k} source={set[k]} on={face === k} quick={k === "blink"} />
			))}
		</View>
	);
}

function Expression({ source, on, quick }: { source: ImageSourcePropType; on: boolean; quick: boolean }) {
	const shown = useSharedValue(on ? 1 : 0);
	useEffect(() => {
		// Fades out slower than in: two faces overlap, and the plain one never flashes between.
		shown.value = withTiming(on ? 1 : 0, { duration: quick ? 55 : on ? 110 : 220 });
	}, [on, quick, shown]);
	const style = useAnimatedStyle(() => ({ opacity: shown.value }));
	return <Animated.Image source={source} style={[StyleSheet.absoluteFill, styles.face, style]} fadeDuration={0} accessibilityIgnoresInvertColors />;
}

const styles = StyleSheet.create({
	face: { width: "100%", height: "100%" },
});
