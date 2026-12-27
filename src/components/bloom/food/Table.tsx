import { mix } from "@/src/utils/color";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from "react-native-reanimated";
import Svg, { Circle, Ellipse, Line, Path } from "react-native-svg";
import { Water } from "../world/Water";

// These two stand in the picture, so they're drawn in its colours and its ink,
// not the theme's.
const INK = "#14182C";
export const GLASS = { w: 104, h: 176 };
export const BOWL = { w: 214, h: 172 };
export const MACRO = { protein: "#E9785C", carbs: "#F1DFB6", fat: "#EDB23F" } as const;
export type Macro = keyof typeof MACRO;

/** Fills as you drink. A lotus floats on a full one. */
export function Glass({ level }: { level: number }) {
	const inner = GLASS.h - 12;
	const y = useSharedValue(inner);
	const full = level >= 1;
	useEffect(() => {
		// Never quite to the rim, and a sip still shows.
		const share = level <= 0 ? -0.08 : 0.06 + 0.82 * Math.min(1, level);
		y.value = withSpring(inner * (1 - share), { damping: 13, stiffness: 70, reduceMotion: ReduceMotion.System });
	}, [level, inner, y]);
	const rise = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
	return (
		<View style={{ width: GLASS.w, height: GLASS.h }}>
			<View style={styles.glass}>
				<Animated.View style={[StyleSheet.absoluteFill, { height: GLASS.h * 1.2 }, rise]}>
					<Water width={GLASS.w} color="#38A3D8" back="#7CCBEB" />
					{full && (
						<Svg width={46} height={34} style={{ position: "absolute", left: 24, top: -24 }}>
							<Path d="M23 32C9 32 2 24 1 15C11 16 19 22 23 32Z" fill="#F4A9C1" stroke={INK} strokeWidth={2} />
							<Path d="M23 32C37 32 44 24 45 15C35 16 27 22 23 32Z" fill="#F4A9C1" stroke={INK} strokeWidth={2} />
							<Path d="M23 32C13 25 13 12 23 2C33 12 33 25 23 32Z" fill="#FBD3DF" stroke={INK} strokeWidth={2} />
						</Svg>
					)}
				</Animated.View>
			</View>
			<Svg width={GLASS.w} height={GLASS.h} style={StyleSheet.absoluteFill} pointerEvents="none">
				<Path d="M18 26V138" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={7} strokeLinecap="round" />
				<Path d="M31 26V74" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />
				{[0.25, 0.5, 0.75].map((t) => (
					<Line key={t} x1={GLASS.w - 22} x2={GLASS.w - 9} y1={GLASS.h - 10 - t * 144} y2={GLASS.h - 10 - t * 144} stroke={INK} strokeOpacity={0.55} strokeWidth={2.5} strokeLinecap="round" />
				))}
				<Ellipse cx={GLASS.w / 2} cy={8} rx={GLASS.w / 2 - 3} ry={6.5} fill="#FFFFFF" fillOpacity={0.28} stroke={INK} strokeWidth={3.5} />
			</Svg>
		</View>
	);
}

// Bottom row first, so the heap grows the way food does.
const HEAP: [x: number, y: number][] = [
	[66, 76], [148, 76], [107, 80], [86, 50], [128, 50], [48, 56], [166, 56], [107, 26], [70, 26], [144, 26],
];

/** A tenth of the day's goal per dumpling, coloured by what the food was made of. */
export function Bowl({ share, macros }: { share: number; macros: Record<Macro, number> }) {
	const count = share <= 0 ? 0 : Math.max(1, Math.min(10, Math.round(share * 10)));
	const kcal = { protein: macros.protein * 4, carbs: macros.carbs * 4, fat: macros.fat * 9 };
	const sum = kcal.protein + kcal.carbs + kcal.fat;
	const color = (i: number) => {
		// Spread by a stride of 7, so the colours mix instead of stacking up.
		const at = ((((i * 7) % count) + 0.5) / count) * sum;
		if (!sum) return MACRO.carbs;
		return at < kcal.carbs ? MACRO.carbs : at < kcal.carbs + kcal.protein ? MACRO.protein : MACRO.fat;
	};
	return (
		<View style={{ width: BOWL.w, height: BOWL.h }}>
			<Svg width={BOWL.w} height={BOWL.h} style={StyleSheet.absoluteFill}>
				<Ellipse cx={107} cy={86} rx={99} ry={20} fill="#1F2A4D" stroke={INK} strokeWidth={4} />
			</Svg>
			{HEAP.slice(0, count).map(([x, y], i) => (
				<Animated.View key={i} entering={ZoomIn.springify().damping(12).delay(i * 45).reduceMotion(ReduceMotion.System)} style={{ position: "absolute", left: x - 27, top: y - 24, zIndex: 10 - Math.round((100 - y) / 25) }}>
					<Svg width={54} height={54}>
						<Circle cx={27} cy={27} r={24} fill={color(i)} stroke={INK} strokeWidth={3.5} />
						<Path d="M8 34A20 20 0 0 0 46 34A24 24 0 0 1 8 34Z" fill={mix(color(i), "#5A2B2B", 0.3)} />
						<Ellipse cx={20} cy={17} rx={7} ry={4.5} fill="#FFFFFF" fillOpacity={0.65} transform="rotate(-28 20 17)" />
					</Svg>
				</Animated.View>
			))}
			<Svg width={BOWL.w} height={BOWL.h} style={[StyleSheet.absoluteFill, { zIndex: 20 }]} pointerEvents="none">
				<Path d="M8 86C10 134 46 160 76 162H138C168 160 204 134 206 86C186 112 28 112 8 86Z" fill="#E9EEF6" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
				<Path d="M168 110C160 138 142 152 124 158H138C166 156 198 132 203 96C194 104 182 108 168 110Z" fill="#AFBDD6" />
				<Path d="M13 104C34 122 180 122 201 104L198 116C176 132 38 132 16 116Z" fill="#3E6FB5" />
				<Path d="M76 162L72 169H142L138 162Z" fill="#C6D0E2" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
				<Path d="M28 122C34 136 44 146 56 151" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none" />
			</Svg>
		</View>
	);
}

const styles = StyleSheet.create({
	glass: {
		position: "absolute",
		left: 1,
		right: 1,
		top: 6,
		bottom: 0,
		overflow: "hidden",
		borderWidth: 4,
		borderTopWidth: 0,
		borderColor: INK,
		borderBottomLeftRadius: 24,
		borderBottomRightRadius: 24,
		backgroundColor: "#DDF2FB55",
	},
});
