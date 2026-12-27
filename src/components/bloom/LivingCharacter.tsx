import { CharacterId, characterById } from "@/src/constants/characters";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { Mood, MOOD_MS, standInView, useReactions } from "@/src/context/reactionStore";
import type { StageId } from "@/src/services/game/xp";
import { mix } from "@/src/utils/color";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, {
	cancelAnimation,
	Easing,
	FadeIn,
	FadeOut,
	interpolate,
	SharedValue,
	runOnJS,
	useAnimatedReaction,
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withDelay,
	withRepeat,
	withSequence,
	withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { ART_RATIO } from "./CharacterArt";
import { Face, Faces } from "./Faces";
import { petalPath } from "./LotusBloom";

const up = Easing.out(Easing.quad);
const down = Easing.in(Easing.quad);
const soft = Easing.inOut(Easing.sin);
const to = (value: number, duration: number, easing = soft) => withTiming(value, { duration, easing });

interface Props {
	character: CharacterId;
	stage: StageId;
	height: number;
	/** The face it wears when nothing is happening. */
	rest?: Mood;
	/** Off while the screen is out of sight: no breathing, no blinking. */
	active?: boolean;
	/** Counts as in view, so the character doesn't also pop up from below. */
	stands?: boolean;
	/** Answers to what happens in the app. Off when `play` decides. */
	listens?: boolean;
	/** Plays this once, when it appears and whenever the key changes. */
	play?: { mood: Mood; key: string | number; delay?: number };
	/** A tap makes it react. */
	touchable?: boolean;
	label?: string;
	/** XP on a dark tag, for pages without a dark picture behind. */
	badge?: boolean;
	/** How high it jumps. Lower where its faded edge is tucked under something. */
	hop?: number;
	style?: StyleProp<ViewStyle>;
}

/** The character, alive: it breathes, blinks, and shows how it feels about what you did. */
export function LivingCharacter({ character, stage, height, rest = "calm", active = true, stands, listens = true, play, touchable, label, badge, hop = 1, style }: Props) {
	const c = characterById(character);
	const width = height * ART_RATIO;
	const still = useReducedMotion();
	const heard = useReactions((s) => (listens && active ? s.current : null));
	const [mine, setMine] = useState<{ mood: Mood; id: string } | null>(null);
	const [blinking, setBlinking] = useState(false);

	useEffect(() => (stands && active ? standInView() : undefined), [stands, active]);

	const own = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const perform = useCallback((mood: Mood, id: string) => {
		clearTimeout(own.current);
		setMine({ mood, id });
		own.current = setTimeout(() => setMine(null), MOOD_MS[mood]);
	}, []);
	useEffect(() => () => clearTimeout(own.current), []);

	const playKey = play?.key;
	const playMood = play?.mood;
	const playDelay = play?.delay ?? 0;
	useEffect(() => {
		if (playKey === undefined || !playMood) return;
		const timer = setTimeout(() => perform(playMood, `play${playKey}`), playDelay);
		return () => clearTimeout(timer);
	}, [playKey, playMood, playDelay, perform]);

	const now = heard ? { mood: heard.mood, id: `heard${heard.id}` } : mine;
	const mood = now?.mood;
	const id = now?.id;

	// ---------- Body ----------
	const y = useSharedValue(0);
	const tilt = useSharedValue(0);
	const squash = useSharedValue(1);
	const breath = useSharedValue(0);

	useEffect(() => {
		if (still || !active) return;
		breath.value = withRepeat(to(1, 1900), -1, true);
		return () => {
			cancelAnimation(breath);
			breath.value = 0;
		};
	}, [active, breath, still]);

	useEffect(() => {
		if (!mood || still) return;
		// Sized to the figure, so the same jump works at any height.
		const u = height / 250;
		const h = u * hop;
		if (mood === "joy") {
			y.value = withSequence(to(5 * u, 110), to(-40 * h, 210, up), to(0, 190, down), to(-26 * h, 180, up), to(0, 170, down), to(-11 * h, 130, up), to(0, 130, down));
			squash.value = withSequence(to(0.93, 110), to(1.05, 210), to(1.02, 150), to(0.93, 70), to(1.04, 150), to(0.95, 180), to(1, 220));
			tilt.value = withSequence(to(0, 110), to(-5, 210), to(4, 280), to(-4, 260), to(2, 200), to(0, 220));
		} else if (mood === "happy") {
			y.value = withSequence(to(4 * u, 100), to(-21 * h, 190, up), to(0, 180, down));
			squash.value = withSequence(to(0.95, 100), to(1.035, 190), to(1, 140), to(0.955, 70), to(1.01, 140), to(1, 160));
			tilt.value = withSequence(to(0, 100), to(-3, 190), to(2, 220), to(0, 240));
		} else if (mood === "calm") {
			y.value = withSequence(to(6 * u, 170), to(0, 240));
			squash.value = withSequence(to(0.985, 170), to(1, 240));
		} else if (mood === "worry") {
			tilt.value = withSequence(to(-2.6, 170), to(2.4, 230), to(-2, 210), to(1.6, 200), to(-0.8, 180), to(0, 200));
			squash.value = withSequence(to(0.975, 260), withDelay(1700, to(1, 420)));
		} else {
			y.value = withSequence(to(13 * u, 520), withDelay(1750, to(0, 620)));
			tilt.value = withSequence(to(-3.6, 520), withDelay(1750, to(0, 620)));
			squash.value = withSequence(to(0.955, 520), withDelay(1750, to(1, 620)));
		}
	}, [id, mood, height, hop, squash, still, tilt, y]);

	const body = useAnimatedStyle(() => ({
		transform: [{ translateY: y.value }, { rotate: `${tilt.value}deg` }, { scaleX: 2 - squash.value - breath.value * 0.003 }, { scaleY: squash.value + breath.value * 0.012 }],
	}));

	// ---------- Face ----------
	const feeling = mood ?? rest;
	const canBlink = active && feeling === "calm";
	useEffect(() => {
		if (!canBlink) return;
		let timer: ReturnType<typeof setTimeout>;
		const shut = () => {
			setBlinking(true);
			timer = setTimeout(() => {
				setBlinking(false);
				timer = setTimeout(shut, 2400 + Math.random() * 3600);
			}, 130);
		};
		// A calm reaction is a nod with closed eyes, so it starts with one.
		timer = setTimeout(shut, mood === "calm" ? 60 : 1200 + Math.random() * 2400);
		return () => {
			clearTimeout(timer);
			setBlinking(false);
		};
	}, [canBlink, mood]);
	// Only the eyes are painted on the blink, so it can't sit on another mouth.
	const face: Face | null = feeling === "calm" ? (blinking ? "blink" : null) : feeling;

	const taps = useRef<number[]>([]);
	const poke = () => {
		const at = Date.now();
		taps.current = [...taps.current.filter((t) => at - t < 2500), at];
		perform(taps.current.length > 4 ? "worry" : taps.current.length > 2 ? "joy" : "happy", `poke${at}`);
	};

	const figure = (
		<Animated.View style={[{ width, height, transformOrigin: "50% 100%" }, body]}>
			<Image source={c.art[stage]} style={{ width, height }} fadeDuration={0} accessibilityIgnoresInvertColors />
			<Faces character={c.id} stage={stage} width={width} height={height} face={face} />
			{mood === "sad" && (
				// The fade drives opacity up to 1, so the shade's own strength sits outside it.
				<View style={{ position: "absolute", opacity: 0.32 }}>
					<Animated.Image source={c.art[stage]} entering={FadeIn.duration(520)} exiting={FadeOut.duration(520)} style={{ width, height, tintColor: "#0B1537" }} fadeDuration={0} />
				</View>
			)}
		</Animated.View>
	);

	return (
		<View style={[{ width, height }, style]} pointerEvents={touchable ? "box-none" : "none"} accessible={!!label && !touchable} accessibilityLabel={touchable ? undefined : label}>
			{!still && mood && (mood === "joy" || mood === "happy") && <Petals key={`p${id}`} color={c.tint} width={width} height={height} many={mood === "joy"} />}
			{touchable ? (
				<Pressable onPress={poke} accessibilityRole="imagebutton" accessibilityLabel={label}>
					{figure}
				</Pressable>
			) : (
				figure
			)}
			{!!heard?.xp && <XpFloat key={`x${heard.id}${heard.xp}`} xp={heard.xp} width={width} height={height} badge={badge} />}
		</View>
	);
}

/** Whether the page is still scrolled less than `limit`, so the character at its top can be seen. */
export function useNear(scroll: SharedValue<number>, limit: number) {
	const [near, setNear] = useState(true);
	useAnimatedReaction(
		() => scroll.value < limit,
		(now, before) => {
			if (now !== before) runOnJS(setNear)(now);
		},
	);
	return near;
}

// ---------- What flies off ----------

function PetalBit({ t, i, count, color, width, height }: { t: SharedValue<number>; i: number; count: number; color: string; width: number; height: number }) {
	// A fan over the shoulders, wider for a big one.
	const angle = (-90 + (i / (count - 1) - 0.5) * (count > 5 ? 170 : 110)) * (Math.PI / 180);
	const reach = height * (0.42 + (i % 3) * 0.09);
	const size = height * (0.05 + (i % 2) * 0.018);
	const style = useAnimatedStyle(() => ({
		opacity: interpolate(t.value, [0, 0.12, 0.62, 1], [0, 1, 1, 0]),
		transform: [
			{ translateX: Math.cos(angle) * reach * t.value },
			{ translateY: Math.sin(angle) * reach * t.value + height * 0.3 * t.value * t.value },
			{ rotate: `${angle * 57 + 90 + 190 * t.value * (i % 2 ? 1 : -1)}deg` },
			{ scale: interpolate(t.value, [0, 0.25, 1], [0.3, 1, 0.8]) },
		],
	}));
	return (
		<Animated.View style={[{ position: "absolute", left: width / 2 - size / 2, top: height * 0.4 }, style]}>
			<Svg width={size} height={size * 1.7}>
				<Path d={petalPath(size / 2, size * 1.7)} fill={color} />
			</Svg>
		</Animated.View>
	);
}

function Petals({ color, width, height, many }: { color: string; width: number; height: number; many: boolean }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(140, withTiming(1, { duration: many ? 1300 : 950, easing: Easing.out(Easing.cubic) }));
	}, [many, t]);
	const count = many ? 11 : 5;
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none">
			{Array.from({ length: count }, (_, i) => (
				<PetalBit key={i} t={t} i={i} count={count} color={i % 3 === 1 ? "#FFD36B" : i % 3 ? color : mix(color, "#FFFFFF", 0.4)} width={width} height={height} />
			))}
		</View>
	);
}

/** "+21 XP" goes up in gold; XP taken back sinks towards the head and fades. */
function XpFloat({ xp, width, height, badge }: { xp: number; width: number; height: number; badge?: boolean }) {
	const t = useSharedValue(0);
	const gain = xp > 0;
	useEffect(() => {
		t.value = withDelay(120, withTiming(1, { duration: gain ? 1500 : 1900, easing: Easing.out(Easing.cubic) }));
	}, [gain, t]);
	const travel = height * 0.2;
	const style = useAnimatedStyle(() => ({
		opacity: interpolate(t.value, [0, 0.12, 0.8, 1], [0, 1, 1, 0]),
		transform: [{ translateY: gain ? -travel * t.value : -travel * 0.9 * (1 - t.value) }, { scale: interpolate(t.value, [0, 0.2, 1], [gain ? 0.6 : 1.1, 1.05, 1]) }],
	}));
	return (
		<Animated.View style={[{ position: "absolute", left: -40, right: -40, top: gain ? height * 0.1 : -31, width: width + 80, alignItems: "center" }, style]} pointerEvents="none">
			<Text style={[styles.xp, badge && styles.badge, { color: gain ? "#FFD36B" : "#FFB3AC" }]} allowFontScaling={false}>
				{gain ? "+" : "−"}
				{Math.abs(xp)} XP
			</Text>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	badge: { fontSize: 20, lineHeight: 26, paddingHorizontal: 11, paddingVertical: 3, borderRadius: 15, overflow: "hidden", backgroundColor: "#0B1026", textShadowRadius: 0 },
	xp: {
		fontFamily: BLOOM_DISPLAY,
		fontSize: 25,
		lineHeight: 31,
		letterSpacing: -0.5,
		textShadowColor: "#070B1CE6",
		textShadowRadius: 9,
		textShadowOffset: { width: 0, height: 1 },
	},
});
