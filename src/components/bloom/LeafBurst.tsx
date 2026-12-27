import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
	Easing,
	interpolate,
	SharedValue,
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";

const COUNT = 8;

function Leaf({ t, index, color }: { t: SharedValue<number>; index: number; color: string }) {
	const angle = (index / COUNT) * Math.PI * 2 + 0.3;
	const reach = 26 + (index % 3) * 9;
	const style = useAnimatedStyle(() => ({
		opacity: interpolate(t.value, [0, 0.55, 1], [1, 1, 0]),
		transform: [
			{ translateX: Math.cos(angle) * reach * t.value },
			{ translateY: Math.sin(angle) * reach * t.value + 22 * t.value * t.value },
			{ rotate: `${angle * 57 + 160 * t.value}deg` },
			{ scale: interpolate(t.value, [0, 0.2, 1], [0.3, 1, 0.8]) },
		],
	}));
	return (
		<Animated.View
			style={[
				{
					position: "absolute",
					left: -4,
					top: -6,
					width: 8,
					height: 12,
					borderTopLeftRadius: 8,
					borderBottomRightRadius: 8,
					borderTopRightRadius: 1,
					borderBottomLeftRadius: 1,
					backgroundColor: color,
				},
				style,
			]}
		/>
	);
}

/** Petals flying off a leaf the moment it's completed. Mount it to play it. */
export function LeafBurst({ color }: { color: string }) {
	const reduced = useReducedMotion();
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(1, { duration: 650, easing: Easing.bezier(0.15, 0.8, 0.3, 1) });
	}, [t]);
	if (reduced) return null;
	return (
		<View pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0 }}>
			{Array.from({ length: COUNT }, (_, i) => (
				<Leaf key={i} t={t} index={i} color={color} />
			))}
		</View>
	);
}
