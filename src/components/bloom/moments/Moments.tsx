import { BackHandler } from "@/src/utils/back";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useIsBloom } from "@/src/context/gameStore";
import type { Mood } from "@/src/context/reactionStore";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { Moment, useMoments } from "@/src/context/momentStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useEffect, useMemo } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
	Easing,
	FadeIn,
	FadeInDown,
	FadeOut,
	interpolate,
	ReduceMotion,
	SharedValue,
	SlideInDown,
	SlideOutDown,
	useAnimatedStyle,
	useSharedValue,
	withDelay,
	withSequence,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { BodyModel, Heat } from "../body/BodyModel";
import { ART_RATIO } from "../CharacterArt";
import { petalPath } from "../LotusBloom";
import { LivingCharacter } from "../LivingCharacter";
import { Water } from "../world/Water";

const REDUCE = ReduceMotion.System;
/** How long each stays if nobody taps. The workout one waits. */
const STAY = { bloom: 2600, income: 2800, over: 4600, near: 4000, spent: 2200, workout: 0 } as const;

const say = (m: Moment): string =>
	m.kind === "bloom"
		? `Full bloom. Every habit done today. Plus ${m.xp} XP`
		: m.kind === "workout"
			? `${m.name} finished. ${m.minutes} minutes, ${m.sets} sets. Plus ${m.xp} XP`
			: m.kind === "income"
				? `${m.amount}. ${m.line}`
				: m.kind === "spent"
					? m.line
					: `${m.title}. ${m.line}. ${m.tip}`;

/** Mounted once at the root. One moment at a time; a tap ends it. */
export function Moments() {
	const bloom = useIsBloom();
	const theme = useColors();
	const current = useMoments((s) => s.current);
	const clear = useMoments((s) => s.clear);

	useEffect(() => {
		if (!current) return;
		AccessibilityInfo.announceForAccessibility(say(current));
		const stay = STAY[current.kind];
		const timer = stay ? setTimeout(clear, stay) : undefined;
		const back = current.kind === "spent" ? null : BackHandler.addEventListener("hardwareBackPress", () => (clear(), true));
		return () => {
			if (timer) clearTimeout(timer);
			back?.remove();
		};
	}, [current, clear]);

	if (!bloom || !current) return null;
	if (current.kind === "spent") return <Ripple key={current.id} line={current.line} theme={theme} onPress={clear} />;
	return (
		<Animated.View key={current.id} style={StyleSheet.absoluteFill} entering={FadeIn.duration(180)} exiting={FadeOut.duration(220)}>
			<Pressable style={{ flex: 1 }} onPress={clear} accessibilityRole="button" accessibilityLabel={`${say(current)}. Tap to close`}>
				{current.kind === "income" && <Income {...current} theme={theme} />}
				{(current.kind === "over" || current.kind === "near") && <Drain {...current} theme={theme} />}
				{current.kind === "bloom" && <FullBloom {...current} theme={theme} />}
				{current.kind === "workout" && <Finished {...current} theme={theme} />}
			</Pressable>
		</Animated.View>
	);
}

const Words = ({ children, delay = 260 }: { children: ReactNode; delay?: number }) => (
	<Animated.View entering={FadeInDown.delay(delay).springify().damping(20).stiffness(170).reduceMotion(REDUCE)}>{children}</Animated.View>
);

/** You, in the middle of it. Rises from the foot of the screen and keeps the feeling until it closes. */
function You({ mood, height, left, delay = 240 }: { mood: Mood; height: number; left?: number; delay?: number }) {
	const { width } = useWindowDimensions();
	const { character, stage } = useGameProgress();
	return (
		<Animated.View
			entering={SlideInDown.delay(delay).springify().damping(25).stiffness(150).reduceMotion(REDUCE)}
			// Its painted lower edge fades out, so that part stays below the screen.
			style={{ position: "absolute", bottom: -height * 0.2, left: left ?? (width - height * ART_RATIO) / 2 }}
			pointerEvents="none"
		>
			<LivingCharacter character={character.id} stage={stage.id} height={height} rest={mood} listens={false} play={{ mood, key: mood, delay: delay + 420 }} hop={0.55} />
		</Animated.View>
	);
}

/* ---------- Everyday spending: one drop on the water ---------- */

function Ring({ delay, color }: { delay: number; color: string }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(delay, withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad), reduceMotion: REDUCE }));
	}, [delay, t]);
	const style = useAnimatedStyle(() => ({ opacity: 0.9 * (1 - t.value), transform: [{ scaleX: 0.2 + t.value * 2.6 }, { scaleY: 0.12 + t.value * 1.1 }] }));
	return <Animated.View style={[{ position: "absolute", width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: color }, style]} />;
}

function Ripple({ line, theme, onPress }: { line: string; theme: Theme; onPress: () => void }) {
	return (
		<Animated.View
			style={styles.ripple}
			pointerEvents="box-none"
			entering={SlideInDown.springify().damping(24).stiffness(220).reduceMotion(REDUCE)}
			exiting={SlideOutDown.duration(200)}
		>
			<Pressable onPress={onPress} style={[styles.rippleBody, { backgroundColor: theme.text }]}>
				<View style={{ width: 34, height: 26, alignItems: "center", justifyContent: "center" }}>
					<Ring delay={180} color={theme.background} />
					<Ring delay={420} color={theme.background} />
					<Ionicons name="water" size={15} color={theme.background} />
				</View>
				<Text style={{ flexShrink: 1, fontSize: 15, fontWeight: "600", color: theme.background }}>{line}</Text>
			</Pressable>
		</Animated.View>
	);
}

/* ---------- Money in: the water rises and gold comes down ---------- */

function Drop({ x, delay, size, travel, color }: { x: number; delay: number; size: number; travel: number; color: string }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.in(Easing.quad), reduceMotion: REDUCE }));
	}, [delay, t]);
	const style = useAnimatedStyle(() => ({
		opacity: interpolate(t.value, [0, 0.08, 0.92, 1], [0, 1, 1, 0]),
		transform: [{ translateY: t.value * travel }, { rotate: `${t.value * 200}deg` }],
	}));
	return (
		<Animated.View style={[{ position: "absolute", top: -size, left: x }, style]}>
			<Svg width={size} height={size * 1.7}>
				<Path d={petalPath(size / 2, size * 1.7)} fill={color} />
			</Svg>
		</Animated.View>
	);
}

function Income({ amount, line, theme }: Extract<Moment, { kind: "income" }> & { theme: Theme }) {
	const { width, height } = useWindowDimensions();
	const rise = useSharedValue(1);
	useEffect(() => {
		rise.value = withDelay(120, withSpring(0, { damping: 18, stiffness: 60, mass: 1.2, reduceMotion: REDUCE }));
	}, [rise]);
	const level = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value * height * 0.62 }] }));
	const deep = mix(theme.success, "#06122B", 0.62);
	const gold = "#FFCF4A";
	return (
		<View style={[StyleSheet.absoluteFill, { backgroundColor: "#07112AE6" }]}>
			{Array.from({ length: 16 }, (_, i) => (
				<Drop
					key={i}
					x={((i * 0.618) % 1) * (width - 20)}
					delay={(i * 83) % 700}
					size={10 + (i % 4) * 4}
					travel={height * 0.5}
					color={i % 3 ? gold : mix(gold, "#FFFFFF", 0.5)}
				/>
			))}
			<Animated.View style={[{ position: "absolute", left: 0, right: 0, bottom: 0, top: height * 0.42 }, level]}>
				<Water width={width} color={deep} back={theme.success} />
			</Animated.View>
			<You mood="joy" height={height * 0.42} />
			<View style={[styles.words, { top: height * 0.47 }]} pointerEvents="none">
				<Words delay={420}>
					<Text style={styles.huge} numberOfLines={1} adjustsFontSizeToFit>
						{amount}
					</Text>
				</Words>
				<Words delay={520}>
					<Text style={styles.line}>{line}</Text>
				</Words>
			</View>
		</View>
	);
}

/* ---------- Over budget: the water drains and the lotus closes ---------- */

function Wilt({ angle, t, color, length }: { angle: number; t: SharedValue<number>; color: string; length: number }) {
	const w = length * 0.3;
	const style = useAnimatedStyle(() => ({
		transform: [{ rotate: `${interpolate(t.value, [0, 1], [angle, angle * 1.75])}deg` }, { scaleY: interpolate(t.value, [0, 1], [1, 0.82]) }],
	}));
	return (
		<Animated.View style={[{ position: "absolute", bottom: 0, left: -w, width: w * 2, height: length, transformOrigin: "50% 100%" }, style]}>
			<Svg width={w * 2} height={length}>
				<Path d={petalPath(w, length)} fill={color} stroke="#1A0D12" strokeOpacity={0.35} strokeWidth={2} />
			</Svg>
		</Animated.View>
	);
}

function Drain({ kind, title, line, tip, theme }: Extract<Moment, { kind: "over" | "near" }> & { theme: Theme }) {
	const { width, height } = useWindowDimensions();
	const over = kind === "over";
	const t = useSharedValue(0);
	const shake = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(160, withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic), reduceMotion: REDUCE }));
		if (over) {
			shake.value = withSequence(
				...[7, -6, 4, -2, 0].map((x) => withTiming(x, { duration: 55, reduceMotion: REDUCE })),
			);
		}
	}, [over, shake, t]);
	const tone = over ? theme.error : theme.warning;
	const from = height * 0.36;
	const to = height * (over ? 0.9 : 0.66);
	const level = useAnimatedStyle(() => ({ transform: [{ translateY: from + (to - from) * t.value }] }));
	const flower = useAnimatedStyle(() => ({
		transform: [{ translateY: from + (to - from) * t.value }, { translateX: shake.value }, { rotate: `${t.value * (over ? -9 : -3)}deg` }],
	}));
	const petals = mix(tone, "#7A6A72", over ? 0.45 : 0.1);
	return (
		<View style={[StyleSheet.absoluteFill, { backgroundColor: mix(tone, "#0B0710", 0.88) + "F2" }]}>
			<Animated.View style={[{ position: "absolute", top: 0, left: width * 0.24, width: 0, height: 0 }, flower]}>
				{[-62, 62, -34, 34, 0].map((a) => (
					<View key={a} style={{ position: "absolute", bottom: -10 }}>
						<Wilt angle={a} t={t} color={mix(petals, "#000000", Math.abs(a) / 180)} length={104} />
					</View>
				))}
			</Animated.View>
			<Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height }, level]}>
				<Water width={width} color={mix(tone, "#120A14", 0.72)} back={mix(tone, "#120A14", 0.4)} />
			</Animated.View>
			<You mood={over ? "sad" : "worry"} height={height * 0.46} left={width - height * 0.46 * ART_RATIO + 14} />
			<View style={[styles.words, { top: height * 0.14 }]} pointerEvents="none">
				<Words>
					<Text style={[styles.big, { color: "#FFFFFF" }]}>{title}</Text>
				</Words>
				<Words delay={360}>
					<Text style={styles.line}>{line}</Text>
				</Words>
				<Words delay={900}>
					<Text style={[styles.tip, { color: mix(tone, "#FFFFFF", 0.62) }]}>{tip}</Text>
				</Words>
			</View>
		</View>
	);
}

/* ---------- Every habit done: the whole lotus opens ---------- */

function BigPetal({ index, count, color, length }: { index: number; count: number; color: string; length: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(index * 45, withSpring(1, { damping: 11, stiffness: 110, mass: 1, reduceMotion: REDUCE }));
	}, [index, t]);
	const angle = (index / count) * 360;
	const w = Math.min(length * 0.34, (Math.PI * length * 0.72) / count);
	const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle - 80 * (1 - t.value)}deg` }, { scale: Math.max(0.01, t.value) }] }));
	return (
		<Animated.View style={[{ position: "absolute", left: -w, bottom: 0, width: w * 2, height: length, transformOrigin: "50% 100%" }, style]}>
			<Svg width={w * 2} height={length}>
				<Path d={petalPath(w, length)} fill={color} stroke="#0A0F22" strokeWidth={2.5} />
				<Path d={petalPath(w * 0.4, length * 0.8)} transform={`translate(${w * 0.6} ${length * 0.12})`} fill="#FFFFFF" opacity={0.22} />
			</Svg>
		</Animated.View>
	);
}

function FullBloom({ colors, xp, theme }: Extract<Moment, { kind: "bloom" }> & { theme: Theme }) {
	const { width, height } = useWindowDimensions();
	const length = Math.min(width * 0.42, height * 0.2, 180);
	const ring = (n: number) => Array.from({ length: n }, (_, i) => colors[i % colors.length] ?? theme.primary);
	return (
		<View style={[StyleSheet.absoluteFill, { backgroundColor: "#080D20EE" }]}>
			<View style={{ position: "absolute", left: width / 2, top: height * 0.28 }}>
				{ring(Math.max(9, Math.min(14, colors.length))).map((c, i, a) => (
					<BigPetal key={`o${i}`} index={i} count={a.length} color={c} length={length} />
				))}
				{ring(7).map((c, i, a) => (
					<BigPetal key={`i${i}`} index={i + 5} count={a.length} color={mix(c, "#FFFFFF", 0.35)} length={length * 0.58} />
				))}
				<View style={{ position: "absolute", left: -20, top: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: "#FFD65C" }} />
			</View>
			<View style={[styles.words, { top: height * 0.28 + length + 20 }]} pointerEvents="none">
				<Words delay={560}>
					<Text style={styles.huge}>Full bloom</Text>
				</Words>
				<Words delay={660}>
					<Text style={styles.line}>Every habit done today. +{xp} XP</Text>
				</Words>
			</View>
			<You mood="joy" height={height * 0.41} delay={420} />
		</View>
	);
}

/* ---------- Workout finished: three cuts, then your body lights up ---------- */

function Cut({ index, color, width, height }: { index: number; color: string; width: number; height: number }) {
	const x = useSharedValue(-1.6);
	useEffect(() => {
		x.value = withDelay(index * 90, withTiming(1.6, { duration: 620, easing: Easing.bezier(0.7, 0, 0.2, 1), reduceMotion: REDUCE }));
	}, [index, x]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * width }] }));
	const h = height / 3 + 44;
	const w = width * 1.5;
	return (
		<Animated.View style={[{ position: "absolute", top: (index * height) / 3 - 22, left: -width * 0.25 }, style]}>
			<Svg width={w} height={h}>
				<Path d={`M${h * 0.4} 0H${w}L${w - h * 0.4} ${h}H0Z`} fill={color} />
			</Svg>
		</Animated.View>
	);
}

function Finished({ name, minutes, sets, volume, heat, xp, theme }: Extract<Moment, { kind: "workout" }> & { theme: Theme }) {
	const { width, height } = useWindowDimensions();
	const sex = useWorkoutStore((s) => s.fitnessProfile?.gender) === "female" ? "female" : "male";
	const lit = useSharedValue(0);
	useEffect(() => {
		lit.value = withDelay(700, withTiming(1, { duration: 700, reduceMotion: REDUCE }));
	}, [lit]);
	const warm = useAnimatedStyle(() => ({ opacity: lit.value }));
	const night: Theme = useMemo(() => ({ ...theme, mode: "dark", background: "#080B18", surfaceElevated: "#27304F" }), [theme]);
	const h = Math.min(height * 0.5, 420);
	const cold: Heat = {};
	const facts = [`${minutes} min`, `${sets} ${sets === 1 ? "set" : "sets"}`, volume].filter(Boolean).join("   ");
	return (
		<View style={[StyleSheet.absoluteFill, { backgroundColor: "#080B18", overflow: "hidden" }]}>
			<View style={{ position: "absolute", top: height * 0.09, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6 }}>
				{(["front", "back"] as const).map((view) => (
					<View key={view}>
						<BodyModel sex={sex} view={view} heat={cold} height={h} theme={night} />
						<Animated.View style={[StyleSheet.absoluteFill, warm]}>
							<BodyModel sex={sex} view={view} heat={heat} height={h} theme={night} alive />
						</Animated.View>
					</View>
				))}
			</View>
			<View style={[styles.words, { top: height * 0.09 + h + 24 }]} pointerEvents="none">
				<Words delay={760}>
					<Text style={styles.big} numberOfLines={2}>
						{name}, done
					</Text>
				</Words>
				<Words delay={860}>
					<Text style={styles.line}>{facts}</Text>
				</Words>
				<Words delay={1000}>
					{xp > 0 && <Text style={[styles.xp, { color: theme.warning }]}>+{xp} XP</Text>}
				</Words>
				<Words delay={1500}>
					<Text style={styles.hint}>Tap to continue</Text>
				</Words>
			</View>
			<You mood="joy" height={height * 0.33} delay={1150} />
			{[theme.primary, theme.warning, theme.error].map((c, i) => (
				<Cut key={i} index={i} color={c} width={width} height={height} />
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	words: { position: "absolute", left: 28, right: 28, alignItems: "center" },
	huge: { fontFamily: BLOOM_DISPLAY, fontSize: 46, lineHeight: 54, letterSpacing: -1.6, color: "#FFFFFF", textAlign: "center" },
	big: { fontFamily: BLOOM_DISPLAY, fontSize: 31, lineHeight: 37, letterSpacing: -0.9, color: "#FFFFFF", textAlign: "center" },
	xp: { fontFamily: BLOOM_DISPLAY, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, marginTop: 14 },
	line: { fontSize: 17, lineHeight: 24, fontWeight: "600", color: "#FFFFFF", opacity: 0.94, textAlign: "center", marginTop: 6 },
	tip: { fontSize: 15, lineHeight: 22, textAlign: "center", marginTop: 14 },
	hint: { fontSize: 13, color: "#FFFFFF", opacity: 0.6, marginTop: 20 },
	ripple: { position: "absolute", left: 20, right: 20, bottom: 88, alignItems: "center" },
	rippleBody: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10, paddingRight: 18, minHeight: 46, borderRadius: 23 },
});
