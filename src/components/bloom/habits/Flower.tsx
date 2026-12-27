import { PressableScale } from "@/src/components/PressableScale";
import { mix } from "@/src/utils/color";
import { tick } from "@/src/utils/haptic";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
	cancelAnimation,
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withDelay,
	withRepeat,
	withSequence,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from "react-native-svg";
import { LeafBurst } from "../LeafBurst";
import { petalPath } from "../LotusBloom";

export const FLOWER = 66;
const REDUCE = ReduceMotion.System;
const R = 27;
const ROUND = 2 * Math.PI * R;

/** An open lotus from above, in the habit's colour. */
const Rosette = React.memo(function Rosette({ color, id }: { color: string; id: string }) {
	const deep = mix(color, "#140A28", 0.42);
	return (
		<Svg width={FLOWER} height={FLOWER} viewBox="-34 -34 68 68">
			<Defs>
				<RadialGradient id={`o${id}`} cx="0" cy="0" r="33" gradientUnits="userSpaceOnUse">
					<Stop offset="0.2" stopColor={mix(color, "#140A28", 0.3)} />
					<Stop offset="1" stopColor={mix(color, "#FFFFFF", 0.3)} />
				</RadialGradient>
				<RadialGradient id={`i${id}`} cx="0" cy="0" r="23" gradientUnits="userSpaceOnUse">
					<Stop offset="0.2" stopColor={color} />
					<Stop offset="1" stopColor={mix(color, "#FFFFFF", 0.78)} />
				</RadialGradient>
			</Defs>
			{Array.from({ length: 9 }, (_, i) => (
				<G key={i} rotation={i * 40} originX={0} originY={0}>
					<Path d={petalPath(9.5, 32)} transform="translate(-9.5 -32)" fill={`url(#o${id})`} stroke={deep} strokeWidth={1.1} />
				</G>
			))}
			{Array.from({ length: 7 }, (_, i) => (
				<G key={`i${i}`} rotation={(i * 360) / 7 + 20} originX={0} originY={0}>
					<Path d={petalPath(7, 22)} transform="translate(-7 -22)" fill={`url(#i${id})`} stroke={deep} strokeWidth={0.9} />
				</G>
			))}
			<Circle r={9.5} fill="#FFD65C" stroke={deep} strokeWidth={1} />
		</Svg>
	);
});

function Wave({ delay, color }: { delay: number; color: string }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad), reduceMotion: REDUCE }));
	}, [delay, t]);
	const style = useAnimatedStyle(() => ({ opacity: 0.8 * (1 - t.value), transform: [{ scale: 0.9 + t.value * 0.9 }] }));
	return <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: FLOWER / 2, borderWidth: 2.5, borderColor: color }, style]} pointerEvents="none" />;
}

function FloatingXp({ xp }: { xp: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic), reduceMotion: REDUCE });
	}, [t]);
	const style = useAnimatedStyle(() => ({ opacity: t.value < 0.65 ? 1 : (1 - t.value) / 0.35, transform: [{ translateX: -78 * t.value }, { scale: 0.8 + 0.2 * Math.min(1, t.value * 4) }] }));
	return (
		<Animated.View style={[{ position: "absolute", top: FLOWER / 2 - 13, left: -30, right: -30, alignItems: "center" }, style]} pointerEvents="none">
			<Text style={styles.xp}>+{xp} XP</Text>
		</Animated.View>
	);
}

interface Props {
	color: string;
	icon: string;
	done: number;
	target: number;
	/** Breathes, so the eye lands on it. */
	next: boolean;
	/** What finishing is worth, shown as it opens. 0 hides it. */
	xp: number;
	label: string;
	onPress: () => void;
}

/** A ring until the habit is done, then a lotus. Tap again to take it back. */
export function Flower({ color, icon, done, target, next, xp, label, onPress }: Props) {
	const goal = Math.max(1, target);
	const complete = done >= goal;
	const [played, setPlayed] = useState(0);

	const bloom = useSharedValue(complete ? 1 : 0);
	const sink = useSharedValue(1);
	const breath = useSharedValue(0);
	const before = useRef(done);
	const tappedAt = useRef(0);
	useEffect(() => {
		const grew = done > before.current;
		before.current = done;
		bloom.value = withSpring(complete ? 1 : 0, { damping: 12, stiffness: 130, mass: 1, reduceMotion: REDUCE });
		// Only a tap that was saved here gets the show, not a refresh.
		if (!grew || Date.now() - tappedAt.current > 5000) return;
		tick(complete ? 28 : 12);
		sink.value = withSequence(withTiming(0.86, { duration: 90, reduceMotion: REDUCE }), withSpring(1, { damping: 9, stiffness: 210, mass: 1, reduceMotion: REDUCE }));
		if (complete) setPlayed((n) => n + 1);
	}, [bloom, complete, done, sink]);
	useEffect(() => {
		if (next) breath.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin), reduceMotion: REDUCE }), -1, true);
		else breath.value = withTiming(0, { duration: 200 });
		return () => cancelAnimation(breath);
	}, [breath, next]);

	const flower = useAnimatedStyle(() => ({
		opacity: Math.min(1, bloom.value * 3),
		transform: [{ rotate: `${(1 - bloom.value) * -110}deg` }, { scale: Math.max(0.01, bloom.value) }],
	}));
	const ring = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - bloom.value * 2) }));
	const all = useAnimatedStyle(() => ({ transform: [{ scale: sink.value }] }));
	const halo = useAnimatedStyle(() => ({ opacity: 0.42 * breath.value, transform: [{ scale: 1 + 0.16 * breath.value }] }));

	return (
		<PressableScale
			onPress={() => {
				tappedAt.current = Date.now();
				onPress();
			}}
			hitSlop={12}
			pressedScale={0.92}
			style={{ width: FLOWER, height: FLOWER }}
			accessibilityRole="checkbox"
			accessibilityState={{ checked: complete ? true : done > 0 ? "mixed" : false }}
			accessibilityLabel={label}
		>
			{played > 0 && (
				<View key={`w${played}`} style={StyleSheet.absoluteFill} pointerEvents="none">
					<Wave delay={0} color="#FFFFFF" />
					<Wave delay={170} color={color} />
				</View>
			)}
			{next && <Animated.View style={[styles.halo, halo]} pointerEvents="none" />}
			<Animated.View style={[StyleSheet.absoluteFill, all]}>
				<Animated.View style={[StyleSheet.absoluteFill, ring]}>
					<Svg width={FLOWER} height={FLOWER}>
						<Circle cx={FLOWER / 2} cy={FLOWER / 2} r={R} fill={next ? "#FFFFFF" : "#0A0F26"} fillOpacity={next ? 1 : 0.55} stroke="#FFFFFF" strokeOpacity={next ? 1 : 0.85} strokeWidth={2} />
						{done > 0 && (
							<Circle
								cx={FLOWER / 2}
								cy={FLOWER / 2}
								r={R}
								fill="none"
								stroke={color}
								strokeWidth={5}
								strokeLinecap="round"
								strokeDasharray={`${(ROUND * done) / goal} ${ROUND}`}
								transform={`rotate(-90 ${FLOWER / 2} ${FLOWER / 2})`}
							/>
						)}
					</Svg>
					<View style={styles.middle}>
						<Ionicons name={icon as any} size={26} color={next ? "#0B1026" : "#FFFFFF"} />
					</View>
				</Animated.View>
				<Animated.View style={[StyleSheet.absoluteFill, flower]}>
					<Rosette color={color} id={color.replace("#", "")} />
					<View style={styles.middle}>
						<Ionicons name="checkmark-sharp" size={14} color="#4A2A00" />
					</View>
				</Animated.View>
			</Animated.View>
			{played > 0 && (
				<View key={`b${played}`} style={StyleSheet.absoluteFill} pointerEvents="none">
					<View style={{ position: "absolute", left: FLOWER / 2, top: FLOWER / 2 }}>
						<LeafBurst color={mix(color, "#FFFFFF", 0.35)} />
					</View>
					{xp > 0 && <FloatingXp xp={xp} />}
				</View>
			)}
		</PressableScale>
	);
}

const styles = StyleSheet.create({
	middle: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
	halo: { position: "absolute", left: 4, top: 4, right: 4, bottom: 4, borderRadius: FLOWER / 2, backgroundColor: "#FFFFFF" },
	xp: { fontSize: 19, lineHeight: 26, fontWeight: "800", color: "#FFFFFF", textShadowColor: "#050816", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
});
