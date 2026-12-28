import type { CharacterId } from "@/src/constants/characters";
import { JOURNEY_DAYS } from "@/src/services/game/quests";
import type { StageId } from "@/src/services/game/xp";
import React, { memo, useEffect, useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { CharacterAvatar } from "../CharacterArt";
import { MARKS, oval, petals, RISE, SPOTS, STRIPS, trail } from "./climb";

const INK = "#43173A";
const FLOWER = 14.5;
const BIG = 24;
const FACE = 50;
const isMark = (day: number) => MARKS.some((m) => m.day === day);
const sizeOf = (day: number) => (isMark(day) ? BIG : FLOWER);

/** Flowers as three paths, however many there are. */
function flowers(days: number[], width: number) {
	let back = "";
	let front = "";
	let heart = "";
	for (const day of days) {
		const x = SPOTS[day].x * width;
		const y = SPOTS[day].y * width;
		const r = sizeOf(day);
		back += petals(x, y, r, 8, day * 0.7);
		front += petals(x, y, r * 0.66, 8, day * 0.7 + Math.PI / 8);
		heart += oval(x, y, r * 0.2);
	}
	return { back, front, heart };
}

function Flowers({ days, width }: { days: number[]; width: number }) {
	const d = flowers(days, width);
	return (
		<>
			<Path d={d.back} fill="#F58DB4" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
			<Path d={d.front} fill="#FFE3EC" stroke={INK} strokeWidth={0.8} strokeLinejoin="round" />
			<Path d={d.heart} fill="#FFC94A" stroke={INK} strokeWidth={0.8} />
		</>
	);
}

interface Props {
	width: number;
	days: number;
	character: CharacterId;
	stage: StageId;
	/** The part of the painting that can be seen; the whole of it when left out. */
	from?: number;
	height?: number;
	/** The last step is taken while you watch, and the next stone glows. */
	alive?: boolean;
	/** Today's flower is still to come. */
	waiting?: boolean;
	picked?: number | null;
}

/** The painted climb: daylight as far as you've come, night above, a flower for every good day. */
export const ClimbMap = memo(function ClimbMap({ width, days, character, stage, from = 0, height = RISE * width, alive = false, waiting = false, picked }: Props) {
	const total = RISE * width;
	const strip = total / STRIPS.length;
	const here = SPOTS[days];
	const light = days >= JOURNEY_DAYS ? 0 : here.y * width - 46;

	const still = useMemo(() => {
		const opened = Array.from({ length: alive ? Math.max(0, days - 1) : days }, (_, i) => i + 1);
		let stones = "";
		for (let day = days + 1; day <= JOURNEY_DAYS; day++) stones += oval(SPOTS[day].x * width, SPOTS[day].y * width, isMark(day) ? 19 : 9, isMark(day) ? 19 : 7);
		return (
			<Svg width={width} height={total} style={StyleSheet.absoluteFill}>
				<Defs>
					<LinearGradient id="night" x1="0" y1="0" x2="0" y2="1">
						<Stop offset="0" stopColor="#0A1036" stopOpacity={0.74} />
						<Stop offset={Math.max(0, 1 - 130 / Math.max(130, light))} stopColor="#0A1036" stopOpacity={0.74} />
						<Stop offset="1" stopColor="#0A1036" stopOpacity={0} />
					</LinearGradient>
				</Defs>
				{light > 0 && <Rect width={width} height={light} fill="url(#night)" />}
				<Path d={trail(days, JOURNEY_DAYS, width)} stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={3} fill="none" />
				<Path d={trail(0, days, width)} stroke={INK} strokeOpacity={0.35} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" fill="none" />
				<Path d={trail(0, days, width)} stroke="#FFF6E4" strokeOpacity={0.9} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
				<Path d={stones} fill="#AEBBE6" fillOpacity={0.5} stroke="#0A1036" strokeOpacity={0.6} strokeWidth={1.2} />
				<Path d={oval(SPOTS[0].x * width, SPOTS[0].y * width, 15, 11)} fill="#FFF6E4" stroke={INK} strokeWidth={1.4} />
				<Flowers days={opened} width={width} />
				{!!picked && <Path d={oval(SPOTS[picked].x * width, SPOTS[picked].y * width, sizeOf(picked) + 5)} fill="none" stroke="#FFFFFF" strokeWidth={3} />}
			</Svg>
		);
	}, [alive, days, light, picked, total, width]);

	return (
		<View style={{ position: "absolute", top: -from, left: 0, width, height: total }} pointerEvents="none">
			{STRIPS.map((source, i) => {
				const top = Math.floor(i * strip);
				if (top > from + height || top + strip < from) return null;
				// One pixel more, so no line shows where they meet.
				return <Image key={i} source={source} style={{ position: "absolute", top, left: 0, width, height: Math.ceil(strip) + 1 }} fadeDuration={0} />;
			})}
			{still}
			{MARKS.filter((m) => m.day > days).map((m) => (
				<Text key={m.day} style={[styles.mark, { left: SPOTS[m.day].x * width - 20, top: SPOTS[m.day].y * width - 12 }]}>
					{m.day}
				</Text>
			))}
			{alive && waiting && days < JOURNEY_DAYS && <Glow x={SPOTS[days + 1].x * width} y={SPOTS[days + 1].y * width} size={sizeOf(days + 1) + 6} />}
			{alive && days > 0 && <NewFlower key={days} day={days} width={width} />}
			<You key={`you-${days}-${alive}`} width={width} days={days} walks={alive && days > 0} character={character} stage={stage} />
		</View>
	);
});

const SPRING = { damping: 13, stiffness: 120, reduceMotion: ReduceMotion.System };

/** The latest day opens as you arrive at it. */
function NewFlower({ day, width }: { day: number; width: number }) {
	const open = useSharedValue(0);
	useEffect(() => {
		open.value = withDelay(850, withSpring(1, SPRING));
	}, [open]);
	const style = useAnimatedStyle(() => ({ opacity: open.value < 0.02 ? 0 : 1, transform: [{ scale: Math.max(0.01, open.value) }] }));
	const r = sizeOf(day) + 3;
	const x = SPOTS[day].x * width;
	const y = SPOTS[day].y * width;
	return (
		<Animated.View style={[{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2 }, style]}>
			<Svg width={r * 2} height={r * 2} viewBox={`${x - r} ${y - r} ${r * 2} ${r * 2}`}>
				<Flowers days={[day]} width={width} />
			</Svg>
		</Animated.View>
	);
}

/** Where today's flower will be. */
function Glow({ x, y, size }: { x: number; y: number; size: number }) {
	const calm = useReducedMotion();
	const t = useSharedValue(calm ? 0.5 : 0);
	useEffect(() => {
		if (!calm) t.value = withRepeat(withTiming(1, { duration: 1300 }), -1, true);
	}, [calm, t]);
	const style = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * t.value, transform: [{ scale: 0.9 + 0.2 * t.value }] }));
	return <Animated.View style={[styles.glow, { left: x - size, top: y - size, width: size * 2, height: size * 2, borderRadius: size }, style]} />;
}

/** You, standing over the stone you've reached. */
function You({ width, days, walks, character, stage }: { width: number; days: number; walks: boolean; character: CharacterId; stage: StageId }) {
	const before = SPOTS[walks ? days - 1 : days];
	const now = SPOTS[days];
	const step = useSharedValue(walks ? 0 : 1);
	useEffect(() => {
		if (walks) step.value = withDelay(450, withSpring(1, SPRING));
	}, [step, walks]);
	const style = useAnimatedStyle(() => ({
		transform: [{ translateX: (before.x - now.x) * width * (1 - step.value) }, { translateY: (before.y - now.y) * width * (1 - step.value) - 14 * Math.sin(Math.PI * Math.min(1, Math.max(0, step.value))) }],
	}));
	const lift = sizeOf(days) + 5;
	return (
		<Animated.View style={[{ position: "absolute", left: now.x * width - FACE / 2, top: now.y * width - FACE - lift, alignItems: "center" }, style]}>
			<View style={styles.tip} />
			<View style={styles.face}>
				<CharacterAvatar character={character} stage={stage} size={FACE} style={{ borderWidth: 3, borderColor: "#FFFFFF" }} />
			</View>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	mark: { position: "absolute", width: 40, lineHeight: 24, textAlign: "center", fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
	glow: { position: "absolute", borderWidth: 3, borderColor: "#FFE08A", backgroundColor: "#FFE08A40" },
	face: { borderRadius: FACE / 2, elevation: 6, shadowColor: "#0A1036", shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
	tip: { position: "absolute", bottom: -4, width: 14, height: 14, backgroundColor: "#FFFFFF", transform: [{ rotate: "45deg" }], borderRadius: 3, elevation: 6 },
});
