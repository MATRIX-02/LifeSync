import mark from "@/src/constants/logoMark.json";
import React, { useEffect, useState } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

/** The same ground as the splash screen in app.json. */
const GROUND = "#0B1026";
/** The splash picture is this wide, in dp, and holds a 1024 box. */
const SIZE = 200;
const UNIT = SIZE / 1024;
/** The middle petal's centre: what we fly through. */
const EYE = (mark.dy - 48) * UNIT;
/** Where the petals join, from the top of the picture. */
const JOIN = SIZE / 2 + (mark.dy + mark.pivotY) * UNIT;
/** The window starts small enough to hide behind the middle petal. */
const HOLE = 18;

let played = false;

/**
 * Covers the app while it restarts into a new version. The fade hides the
 * moment before the new version draws. No picture: it can't load bundled ones.
 */
export const RESTART_COVER = { backgroundColor: GROUND, fade: true, spinner: { enabled: false } };

const Petal = ({ d }: { d: string }) => (
	<Svg width={SIZE} height={SIZE} viewBox={`-512 ${-512 - mark.dy} 1024 1024`}>
		<Path d={d} fill="#FFFFFF" />
	</Svg>
);

/** The first frame on its own: what stands there before the app can draw. */
export function OpeningStill({ onShown }: { onShown?: () => void }) {
	const { width, height } = Dimensions.get("screen");
	return (
		<View style={{ width, height, backgroundColor: GROUND }} onLayout={onShown}>
			<View style={{ position: "absolute", left: width / 2 - SIZE / 2, top: height / 2 - SIZE / 2, width: SIZE, height: SIZE }}>
				{[mark.left, mark.right, mark.center].map((d) => (
					<View key={d} style={styles.petal}>
						<Petal d={d} />
					</View>
				))}
			</View>
		</View>
	);
}

/**
 * Takes over from the system's opening screen on its last frame. When the app
 * behind is ready, the petals open and the app comes out of the middle one.
 * Only transforms move here: the first screen is still busy drawing underneath.
 */
export function OpeningScreen({ ready, onShown }: { ready: boolean; onShown: () => void }) {
	const [on, setOn] = useState(!played);
	const still = useReducedMotion();
	const { width, height } = Dimensions.get("screen");
	const breath = useSharedValue(0);
	const fly = useSharedValue(0);

	const reach = Math.hypot(width, height) / 2 + Math.abs(EYE);
	const far = (reach * 1.05) / HOLE;
	const ring = 2 * (HOLE + reach * 1.1);

	useEffect(() => {
		if (on && !still) breath.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true);
		return () => cancelAnimation(breath);
	}, [breath, on, still]);

	useEffect(() => {
		if (!on) return;
		const leave = () => {
			played = true;
			fly.value = withTiming(1, { duration: still ? 220 : 700, easing: still ? Easing.linear : Easing.bezier(0.5, 0, 0.3, 1) }, (done) => {
				if (done) runOnJS(setOn)(false);
			});
		};
		// A moment for the first screen to draw; and never stuck here.
		const timer = setTimeout(leave, ready ? 480 : 8000);
		return () => clearTimeout(timer);
	}, [fly, on, ready, still]);

	const veil = useAnimatedStyle(() => ({ opacity: still ? 1 - fly.value : 1 }));
	// A ring of ground around a round hole; growing it opens the window.
	const window = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : Math.pow(far, fly.value) }] }));
	const cover = useAnimatedStyle(() => ({ opacity: still || fly.value === 0 ? 1 : 0 }));
	const flower = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : (1 + 0.035 * breath.value * (1 - fly.value)) * (1 + 2.2 * fly.value) }] }));
	const left = useAnimatedStyle(() => ({ opacity: still ? 1 : Math.max(0, 1 - fly.value * 1.7), transform: [{ rotate: `${still ? 0 : -46 * fly.value}deg` }] }));
	const right = useAnimatedStyle(() => ({ opacity: still ? 1 : Math.max(0, 1 - fly.value * 1.7), transform: [{ rotate: `${still ? 0 : 46 * fly.value}deg` }] }));
	const middle = useAnimatedStyle(() => ({ opacity: still ? 1 : Math.max(0, 1 - fly.value * 5) }));

	if (!on) return null;
	return (
		<Animated.View style={[StyleSheet.absoluteFill, { overflow: "hidden" }, veil]} pointerEvents={ready ? "none" : "auto"} accessible={false} importantForAccessibility="no-hide-descendants">
			<View style={{ width, height }} onLayout={onShown}>
				<Animated.View
					style={[
						{ position: "absolute", left: width / 2 - ring / 2, top: height / 2 + EYE - ring / 2, width: ring, height: ring, borderRadius: ring / 2, borderWidth: ring / 2 - HOLE, borderColor: GROUND },
						window,
					]}
				/>
				<Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: GROUND }, cover]} />
				<Animated.View style={[{ position: "absolute", left: width / 2 - SIZE / 2, top: height / 2 - SIZE / 2, width: SIZE, height: SIZE }, flower]}>
					<Animated.View style={[styles.petal, left]}>
						<Petal d={mark.left} />
					</Animated.View>
					<Animated.View style={[styles.petal, right]}>
						<Petal d={mark.right} />
					</Animated.View>
					<Animated.View style={[styles.petal, middle]}>
						<Petal d={mark.center} />
					</Animated.View>
				</Animated.View>
			</View>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	petal: { ...StyleSheet.absoluteFillObject, transformOrigin: [SIZE / 2, JOIN, 0] },
});
