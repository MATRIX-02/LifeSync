// What makes the open lotus fit and live: words that stay inside their petal, a slow
// sway, and pollen drifting up.
import { mix } from "@/src/utils/color";
import React, { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";

/** Half the width of a petal (petalPath) at each height, from the tip. */
function outline(w: number, l: number) {
	const points: [number, number][] = [];
	for (let i = 0; i <= 60; i++) {
		const t = i / 60;
		const u = 1 - t;
		points.push([t ** 3 * l + 3 * u * t * t * 0.72 * l + 3 * u * u * t * 0.26 * l, 3 * u * u * t * 0.8 * w + 3 * u * t * t * w]);
	}
	return (y: number) => {
		if (y <= 0 || y >= l) return 0;
		const i = points.findIndex(([at]) => at >= y);
		const [y0, x0] = points[i - 1];
		const [y1, x1] = points[i];
		return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1);
	};
}

/**
 * Where the icon and the word go, and how large, so that every corner stays inside the
 * petal. They stand upright while the petal leans, so a leaning one has less room.
 */
export function fitFace(w: number, length: number, angle: number, label: string, [from, to]: [number, number], textScale: number) {
	const half = outline(w, length);
	const lean = (-angle * Math.PI) / 180;
	const word = label.length * 7.9 * textScale;
	const line = 17 * textScale;
	// The icon and the word, stacked and centred, as WorldBar draws them.
	const total = 23 + 2 + line;
	const boxes = [
		[11.5, -total / 2, -total / 2 + 23],
		[word / 2, total / 2 - line + 2, total / 2 - 2],
	];
	const corners = boxes.flatMap(([x, top, bottom]) => [-x, x].flatMap((cx) => [top, bottom].map((cy) => [cx, cy])));
	const EDGE = 5;
	const fits = (y: number, scale: number) =>
		corners.every(([cx, cy]) => {
			const x = (cx * Math.cos(lean) - cy * Math.sin(lean)) * scale;
			const down = (cx * Math.sin(lean) + cy * Math.cos(lean)) * scale;
			return Math.abs(x) + EDGE <= half(y + down);
		});
	for (let scale = 1; scale > 0.6; scale -= 0.04) {
		const free: number[] = [];
		for (let i = 0; i <= 16; i++) {
			const y = length * (from + ((to - from) * i) / 16);
			if (fits(y, scale)) free.push(y);
		}
		// Nearer the tip, where the petals beside it stand further away.
		if (free.length) return { y: free[Math.floor(free.length / 4)], scale };
	}
	return { y: length * to, scale: 0.6 };
}

/** Each petal leans a little to and fro, none at the same time. */
export function useSway(index: number, open: boolean): SharedValue<number> {
	const still = useReducedMotion();
	const sway = useSharedValue(0);
	useEffect(() => {
		if (!open || still) return;
		const side = index % 2 ? 1 : -1;
		sway.value = withDelay(
			500 + index * 60,
			withTiming(side * 1.3, { duration: 1100, easing: Easing.inOut(Easing.sin) }, () => {
				sway.value = withRepeat(withTiming(-side * 1.3, { duration: 2300 + index * 170, easing: Easing.inOut(Easing.sin) }), -1, true);
			}),
		);
		return () => {
			cancelAnimation(sway);
			sway.value = withTiming(0, { duration: 160 });
		};
	}, [index, open, still, sway]);
	return sway;
}

interface Mote {
	angle: number;
	far: number;
	size: number;
	time: number;
	wait: number;
	drift: number;
	gold: boolean;
}

/** Light let go by the flower: a burst as it opens, then a few at a time. */
export function Pollen({ open, color }: { open: boolean; color: string }) {
	const still = useReducedMotion();
	const motes = useMemo(
		() =>
			Array.from({ length: 34 }, (_, i): Mote => {
				const r = Math.random;
				return { angle: -78 + (156 * (i + r())) / 34, far: 190 + r() * 130, size: 4 + r() * 5, time: 2300 + r() * 2200, wait: i % 2 ? r() * 260 : 500 + r() * 2200, drift: 8 + r() * 16, gold: i % 3 !== 0 };
			}),
		[],
	);
	if (still) return null;
	return (
		<View style={styles.from} pointerEvents="none">
			{motes.map((m, i) => (
				<Speck key={i} mote={m} open={open} color={m.gold ? "#FFE3A1" : mix(color, "#FFFFFF", 0.6)} />
			))}
		</View>
	);
}

function Speck({ mote, open, color }: { mote: Mote; open: boolean; color: string }) {
	const t = useSharedValue(0);
	const seen = useSharedValue(1);
	useEffect(() => {
		if (!open) {
			seen.value = withTiming(0, { duration: 140 });
			return;
		}
		seen.value = 1;
		t.value = 0;
		t.value = withDelay(mote.wait, withRepeat(withTiming(1, { duration: mote.time, easing: Easing.out(Easing.quad) }), -1));
		return () => cancelAnimation(t);
	}, [mote, open, seen, t]);
	const style = useAnimatedStyle(() => {
		const rad = (mote.angle * Math.PI) / 180;
		const out = 30 + mote.far * t.value;
		return {
			opacity: seen.value * Math.sin(Math.PI * t.value) * 0.95,
			transform: [
				{ translateX: Math.sin(rad) * out + Math.sin(t.value * 7 + mote.angle) * mote.drift * t.value },
				{ translateY: -Math.cos(rad) * out - 26 * t.value * t.value },
				{ scale: 1.1 - 0.6 * t.value },
			],
		};
	});
	return <Animated.View style={[styles.speck, { width: mote.size, height: mote.size, borderRadius: mote.size / 2, backgroundColor: color, shadowColor: color }, style]} />;
}

const styles = StyleSheet.create({
	from: { position: "absolute", bottom: 26, left: "50%", width: 0, height: 0 },
	speck: { position: "absolute", shadowOpacity: 0.9, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
});
