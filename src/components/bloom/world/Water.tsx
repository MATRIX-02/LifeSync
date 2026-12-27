import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
	cancelAnimation,
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

/** Two wavelengths wide, so sliding by one wavelength loops without a seam. */
const wave = (w: number, h: number, crest: number) => {
	const q = w / 4;
	let d = `M0 ${crest}`;
	for (let i = 0; i < 8; i++) d += `q${q / 2} ${i % 2 ? crest : -crest} ${q} 0`;
	return `${d}V${h}H0Z`;
};

function Layer({ width, color, opacity, crest, period, reverse }: { width: number; color: string; opacity: number; crest: number; period: number; reverse?: boolean }) {
	const x = useSharedValue(0);
	useEffect(() => {
		x.value = withRepeat(withTiming(1, { duration: period, easing: Easing.linear, reduceMotion: ReduceMotion.System }), -1, false);
		return () => cancelAnimation(x);
	}, [period, x]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: -width * (reverse ? 1 - x.value : x.value) }] }));
	const h = crest * 2 + 4;
	return (
		<Animated.View style={[{ position: "absolute", top: 0, left: 0, width: width * 2, height: h }, style]}>
			<Svg width={width * 2} height={h}>
				<Path d={wave(width, h, crest)} fill={color} opacity={opacity} />
			</Svg>
		</Animated.View>
	);
}

/** Moving water surface. Everything below the waves is solid `color`. */
export function Water({ width, color, back, children }: { width: number; color: string; back: string; children?: React.ReactNode }) {
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="box-none">
			<View style={{ position: "absolute", top: -14, left: 0, right: 0, height: 30, overflow: "hidden" }} pointerEvents="none">
				<Layer width={width} color={back} opacity={0.75} crest={9} period={9000} reverse />
			</View>
			<View style={{ position: "absolute", top: 0, left: 0, right: 0, height: 20, overflow: "hidden" }} pointerEvents="none">
				<Layer width={width} color={color} opacity={1} crest={7} period={6500} />
			</View>
			<View style={{ position: "absolute", top: 17, left: 0, right: 0, bottom: 0, backgroundColor: color }}>{children}</View>
		</View>
	);
}
