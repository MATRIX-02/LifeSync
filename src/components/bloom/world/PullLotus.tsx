import { useColors } from "@/src/context/themeContext";
import { mix } from "@/src/utils/color";
import { tick } from "@/src/utils/haptic";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
	cancelAnimation,
	Easing,
	interpolate,
	runOnJS,
	SharedValue,
	useAnimatedReaction,
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withRepeat,
	withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { petalPath } from "../LotusBloom";

/** Let go past this and the page reloads. */
export const PULL = 84;
/** How far it hangs below the camera. */
const DROP = 56;
const ANGLES = [-72, -36, 0, 36, 72];
const PETAL = { w: 8, l: 23 };

/**
 * Where the camera is, from the height of the status bar. A Dynamic Island floats 48
 * above the end of it, a notch hangs from the top edge, and older phones have neither.
 */
function camera(top: number) {
	if (top >= 51) return { y: top - 48, width: 126, height: 37, round: 18.5, hangs: false };
	if (top >= 40) return { y: 0, width: 156, height: 30, round: 20, hangs: true };
	return { y: -44, width: 52, height: 40, round: 26, hangs: false };
}

/**
 * iPhone's pull to reload. The system's own wheel sits behind the notch, so here the
 * camera itself lets down a drop with a lotus in it, which opens as you pull and turns
 * while the page loads.
 */
export function PullLotus({ scroll, busy, loading, top }: { scroll: SharedValue<number>; busy: SharedValue<number>; loading: boolean; top: number }) {
	const theme = useColors();
	const still = useReducedMotion();
	const turn = useSharedValue(0);
	const from = camera(top);
	const drop = from.y < 0 ? DROP + 50 : DROP;

	useEffect(() => {
		if (!loading || still) return;
		turn.value = 0;
		turn.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.linear }), -1);
		return () => cancelAnimation(turn);
	}, [loading, still, turn]);

	useAnimatedReaction(
		() => scroll.value < -PULL,
		(far, before) => {
			if (far && before === false) runOnJS(tick)(16);
		},
	);

	const blob = useAnimatedStyle(() => {
		const t = Math.max(busy.value, Math.min(1.12, Math.max(0, -scroll.value) / PULL));
		return {
			opacity: t > 0.02 ? 1 : 0,
			width: interpolate(t, [0, 0.4, 1.12], [from.width, from.width * 0.97, from.hangs ? 112 : Math.min(from.width, 104)]),
			height: from.height + drop * t,
			borderBottomLeftRadius: interpolate(t, [0, 1], [from.round, 30]),
			borderBottomRightRadius: interpolate(t, [0, 1], [from.round, 30]),
		};
	});
	const flower = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360 * busy.value}deg` }] }));

	return (
		<View style={[StyleSheet.absoluteFill, { alignItems: "center" }]} pointerEvents="none">
			<Animated.View style={[styles.blob, { top: from.y, borderTopLeftRadius: from.hangs ? 0 : from.round, borderTopRightRadius: from.hangs ? 0 : from.round }, blob]}>
				<Animated.View style={[styles.flower, flower]}>
					{ANGLES.map((angle, i) => (
						<Leaf key={angle} angle={angle} index={i} scroll={scroll} busy={busy} color={mix(theme.primary, "#FFFFFF", i === 2 ? 0.1 : 0.32)} />
					))}
				</Animated.View>
			</Animated.View>
		</View>
	);
}

function Leaf({ angle, index, scroll, busy, color }: { angle: number; index: number; scroll: SharedValue<number>; busy: SharedValue<number>; color: string }) {
	const style = useAnimatedStyle(() => {
		const t = Math.max(busy.value, Math.min(1, Math.max(0, -scroll.value) / PULL));
		// The middle one first, then outwards. While it loads they stand all the way round.
		const own = Math.min(1, Math.max(0, (t - 0.25 - Math.abs(index - 2) * 0.12) / 0.5));
		return { opacity: own, transform: [{ rotate: `${angle * own * (1 + busy.value)}deg` }, { scale: 0.4 + 0.6 * own }] };
	});
	return (
		<Animated.View style={[styles.leaf, style]}>
			<Svg width={PETAL.w * 2} height={PETAL.l}>
				<Path d={petalPath(PETAL.w, PETAL.l)} fill={color} />
			</Svg>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	blob: { position: "absolute", backgroundColor: "#000000", overflow: "hidden", alignItems: "center", justifyContent: "flex-end" },
	/** Turns about the point the leaves grow from. */
	flower: { width: 52, height: 52, marginBottom: 3 },
	leaf: { position: "absolute", left: 26 - PETAL.w, top: 26 - PETAL.l, transformOrigin: "50% 100%" },
});
