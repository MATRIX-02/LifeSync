import type { Theme } from "@/src/context/themeContext";
import { MUSCLE_GROUP_INFO } from "@/src/data/exerciseDatabase";
import { Heat, heatOf } from "@/src/data/exercise3d/muscles";
import type { MuscleGroup } from "@/src/types/workout";
import { mix } from "@/src/utils/color";
import React, { useEffect, useMemo } from "react";
import { GestureResponderEvent, Image, Pressable, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { HIT_COLUMNS, HIT_KEYS, STILL_RATIO, STILLS } from "./stills";

export type { Heat };
export const BODY_RATIO = STILL_RATIO;

interface Props {
	sex: "male" | "female";
	view: "front" | "back";
	/** 0-100 per muscle group. */
	heat: Heat;
	height: number;
	theme: Theme;
	/** Trained muscles breathe. Off for small or still copies. */
	alive?: boolean;
	onPress?: (muscle: MuscleGroup) => void;
}

/**
 * The body as a picture of the 3D model, with a tinted layer per trained muscle.
 * Shows at once and costs nothing while idle; Body3D is the one you can turn.
 */
export const BodyModel = React.memo(function BodyModel({ sex, view, heat, height, theme, alive = false, onPress }: Props) {
	const still = STILLS[`${sex}-${view}`];
	const worked = useMemo(
		() =>
			(Object.entries(still.masks) as [MuscleGroup, number][])
				.map(([key, mask]) => ({ key, mask, value: heatOf(heat, key) }))
				.filter((m) => m.value > 0)
				.map((m) => ({ ...m, color: heatColor(theme, m.value) })),
		[still, heat, theme],
	);

	const breath = useSharedValue(1);
	useEffect(() => {
		if (!alive) return;
		breath.value = withRepeat(withTiming(0.72, { duration: 1700, reduceMotion: ReduceMotion.System }), -1, true);
		return () => cancelAnimation(breath);
	}, [alive, breath]);
	const glow = useAnimatedStyle(() => ({ opacity: breath.value }));

	const size = { width: height * STILL_RATIO, height };
	const press = (e: GestureResponderEvent) => {
		const cell = size.width / HIT_COLUMNS;
		const [x, y] = [Math.floor(e.nativeEvent.locationX / cell), Math.floor(e.nativeEvent.locationY / cell)];
		// A finger is wider than an arm: take the nearest muscle within two cells.
		for (let r = 0; r <= 2; r++)
			for (let dy = -r; dy <= r; dy++)
				for (let dx = -r; dx <= r; dx++) {
					const c = x + dx >= 0 && x + dx < HIT_COLUMNS ? still.hits[(y + dy) * HIT_COLUMNS + x + dx] : undefined;
					if (c && c !== ".") return onPress!(HIT_KEYS[c.charCodeAt(0) - 97]);
				}
	};

	const picture = (
		<>
			<Image source={still.base} style={size} fadeDuration={0} />
			<Animated.View style={[StyleSheet.absoluteFill, glow]}>
				{worked.map((m) => (
					<Image key={m.key} source={m.mask} style={[size, styles.layer]} tintColor={m.color} fadeDuration={0} />
				))}
			</Animated.View>
		</>
	);
	const label = worked.length
		? `Body, ${view}. Trained: ${worked.map((m) => MUSCLE_GROUP_INFO[m.key].name).join(", ")}`
		: `Body, ${view}. Nothing trained yet`;
	return onPress ? (
		<Pressable style={size} onPress={press} accessibilityLabel={label}>
			<View pointerEvents="none">{picture}</View>
		</Pressable>
	) : (
		<View style={size} accessible accessibilityLabel={label} pointerEvents="none">
			{picture}
		</View>
	);
});

/** Theme colour when lightly worked, amber then red when worked hard. */
export function heatColor(theme: Theme, value: number) {
	if (value <= 0) return theme.surfaceLight;
	if (value < 50) return mix(theme.primary, theme.warning, value / 50);
	return mix(theme.warning, theme.error, (value - 50) / 50);
}

const styles = StyleSheet.create({ layer: { position: "absolute", left: 0, top: 0 } });
