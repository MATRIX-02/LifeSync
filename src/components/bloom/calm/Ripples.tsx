import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { petalPath } from "../LotusBloom";

/** Rings running outward over still water. `flat` tilts them to lie on a pond seen from the bank. */
export function Ripples({ size, color, flat, running = true, count = 3 }: { size: number; color: string; flat?: boolean; running?: boolean; count?: number }) {
	const still = useReducedMotion();
	return (
		<View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", transform: flat ? [{ scaleY: 0.32 }] : [] }} pointerEvents="none">
			{Array.from({ length: count }, (_, i) => (
				<Ring key={i} size={size} color={color} delay={(i * 6000) / count} moving={running && !still} rest={(i + 1) / count} />
			))}
		</View>
	);
}

function Ring({ size, color, delay, moving, rest }: { size: number; color: string; delay: number; moving: boolean; rest: number }) {
	const t = useSharedValue(moving ? 0 : rest);
	useEffect(() => {
		if (!moving) return;
		t.value = 0;
		t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 6000, easing: Easing.out(Easing.quad) }), -1));
		return () => cancelAnimation(t);
	}, [delay, moving, t]);
	const style = useAnimatedStyle(() => ({ opacity: 0.65 * (1 - t.value) * Math.min(1, t.value * 8), transform: [{ scale: 0.25 + 0.75 * t.value }] }));
	return <Animated.View style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: color }, style]} />;
}

const LAYERS = [
	{ n: 8, len: 1, turn: 22.5, fill: "#E98BAA", from: 0.3, to: 1, spin: 34 },
	{ n: 8, len: 0.8, turn: 0, fill: "#F6B7C9", from: 0.36, to: 1, spin: 14 },
	{ n: 6, len: 0.52, turn: 15, fill: "#FCE1E8", from: 0.55, to: 1, spin: -12 },
];

/** A lotus seen from above. `open` runs from a closed bud (0) to a full flower (1). */
export function OpenLotus({ size, open }: { size: number; open: SharedValue<number> }) {
	return (
		<View style={{ width: size, height: size }} pointerEvents="none">
			{LAYERS.map((l, i) => (
				<Layer key={i} size={size} open={open} layer={l} />
			))}
			<View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
				<View style={{ width: size * 0.13, height: size * 0.13, borderRadius: size, backgroundColor: "#FFD36B" }} />
			</View>
		</View>
	);
}

function Layer({ size, open, layer }: { size: number; open: SharedValue<number>; layer: (typeof LAYERS)[number] }) {
	const { from, to, spin } = layer;
	const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin * (open.value - 1)}deg` }, { scale: from + (to - from) * open.value }] }));
	const c = size / 2;
	const len = c * layer.len;
	const wide = len * 0.25;
	return (
		<Animated.View style={[StyleSheet.absoluteFill, style]}>
			<Svg width={size} height={size}>
				{Array.from({ length: layer.n }, (_, i) => (
					<G key={i} rotation={layer.turn + (360 / layer.n) * i} origin={`${c}, ${c}`}>
						<Path d={petalPath(wide, len)} x={c - wide} y={c - len} fill={layer.fill} stroke="#7A2F4B" strokeOpacity={0.55} strokeWidth={1.5} />
					</G>
				))}
			</Svg>
		</Animated.View>
	);
}

/** A lotus on the water, seen from the bank. */
export function FloatingLotus({ size }: { size: number }) {
	const petal = (angle: number, len: number, wide: number, fill: string) => (
		<G key={`${angle}${len}`} rotation={angle} origin="60, 74">
			<Path d={petalPath(wide, len)} x={60 - wide} y={74 - len} fill={fill} stroke="#14182C" strokeWidth={2.2} strokeLinejoin="round" />
		</G>
	);
	return (
		<Svg width={size} height={size * 0.8} viewBox="0 0 120 96">
			<Ellipse cx={60} cy={80} rx={56} ry={12} fill="#2C6B58" stroke="#14182C" strokeWidth={2.2} />
			{[-78, 78].map((a) => petal(a, 52, 12, "#D9718F"))}
			{[-52, 52].map((a) => petal(a, 60, 14, "#E98BAA"))}
			{[-26, 26].map((a) => petal(a, 66, 15, "#F6B7C9"))}
			{petal(0, 68, 16, "#FCE1E8")}
			<Circle cx={60} cy={74} r={5} fill="#FFD36B" />
		</Svg>
	);
}
