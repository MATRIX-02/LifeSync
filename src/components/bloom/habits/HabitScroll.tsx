import { PLACES, placesFor } from "@/src/data/habitPlaces";
import type { HabitToday } from "@/src/services/game/xp";
import { Habit } from "@/src/types";
import { normalizeFrequency } from "@/src/utils/frequency";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Flower, FLOWER } from "./Flower";

/** How far a place's hill reaches over the one before it. Baked into the art. */
export const HILL = 30;
/** The art is 1080 by 640. */
const RATIO = 640 / 1080;
const NEXT = 184;
const WAITING = 122;
const DONE = 92;
// Not motion.ts's easeOut: that one is React Native's and can't run on the UI thread.
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);

type Part = "Morning" | "Afternoon" | "Evening" | "Any time";
const PARTS: Part[] = ["Morning", "Afternoon", "Evening", "Any time"];

/** When in the day a habit sits, from its first reminder. */
function timeOf(habit: Habit): string | null {
	if (!habit.notificationEnabled) return null;
	const freq = normalizeFrequency(habit.frequency, habit.notificationTime);
	return freq.perDay.times?.[0] ?? habit.reminderTime ?? habit.notificationTime ?? null;
}
const partOf = (time: string | null): Part => {
	if (!time) return "Any time";
	const hour = Number(time.split(":")[0]);
	return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
};

interface Props {
	habits: Habit[];
	date: Date;
	isToday: boolean;
	today: Map<string, HabitToday>;
	progress: (habitId: string, date: Date) => { done: number; target: number };
	onToggle: (habit: Habit) => void;
	onOpen: (habit: Habit) => void;
	onHold: (habit: Habit) => void;
	/** The length of the scroll, whenever it changes. */
	onHeight: (height: number) => void;
}

/**
 * The day as one painted scroll. Each habit is a place on it, still in moonlight;
 * finishing it lets the colour in from where you touched.
 */
export function HabitScroll({ habits, date, isToday, today, progress, onToggle, onOpen, onHold, onHeight }: Props) {
	const places = useMemo(() => placesFor(habits), [habits]);
	const stops = habits
		.map((habit) => ({ habit, time: timeOf(habit), ...progress(habit.id, date) }))
		.filter((s) => s.target > 0 || s.done > 0)
		.map((s) => ({ ...s, part: partOf(s.time) }))
		// The user's own order holds inside each part of the day.
		.sort((a, b) => PARTS.indexOf(a.part) - PARTS.indexOf(b.part));
	const next = isToday ? stops.find((s) => s.done < Math.max(1, s.target))?.habit.id : undefined;

	return (
		<View onLayout={(e) => onHeight(Math.round(e.nativeEvent.layout.height))}>
			{stops.map((s, i) => (
				<Place
					key={s.habit.id}
					{...s}
					heading={s.part !== stops[i - 1]?.part ? s.part : null}
					art={PLACES[places.get(s.habit.id)!]}
					next={s.habit.id === next}
					info={today.get(s.habit.id)}
					isToday={isToday}
					onToggle={() => onToggle(s.habit)}
					onOpen={() => onOpen(s.habit)}
					onHold={() => onHold(s.habit)}
				/>
			))}
		</View>
	);
}

interface PlaceProps {
	habit: Habit;
	time: string | null;
	done: number;
	target: number;
	heading: Part | null;
	art: { day: ImageSourcePropType; moon: ImageSourcePropType };
	/** The one to do now stands taller than the rest. */
	next: boolean;
	info?: HabitToday;
	isToday: boolean;
	onToggle: () => void;
	onOpen: () => void;
	onHold: () => void;
}

function Place({ habit, time, done, target, heading, art, next, info, isToday, onToggle, onOpen, onHold }: PlaceProps) {
	const { width } = useWindowDimensions();
	const goal = Math.max(1, target);
	const share = Math.min(1, done / goal);
	const complete = done >= goal;
	const tall = (complete ? DONE : next ? NEXT : WAITING) + (heading ? 20 : 0);

	// The colour gets its moment before the page closes up around it.
	const height = useSharedValue(tall);
	const wasDone = useRef(done);
	useEffect(() => {
		const grew = done > wasDone.current;
		wasDone.current = done;
		height.value = withDelay(grew && complete ? 900 : 0, withTiming(tall, { duration: 420, easing: easeOut, reduceMotion: ReduceMotion.System }));
	}, [complete, done, height, tall]);
	const box = useAnimatedStyle(() => ({ height: height.value + HILL }));

	const streak = info?.streak ?? 0;
	const reward = isToday && !complete ? (info?.reward ?? 0) : 0;
	const facts = [time?.replace(/^0/, ""), goal > 1 ? `${done} of ${goal}` : null, next && reward > 0 ? `${reward} XP` : null].filter(Boolean).join(" · ");
	const why = next && habit.description?.trim();

	return (
		<Animated.View style={[styles.place, box]}>
			<Image source={art.moon} style={{ position: "absolute", top: 0, left: 0, width, height: width * RATIO }} fadeDuration={0} />
			<Colour source={art.day} width={width} share={share} />

			<Pressable
				style={styles.words}
				onPress={onOpen}
				onLongPress={onHold}
				accessibilityRole="button"
				accessibilityLabel={`${habit.name} details`}
				accessibilityHint="Hold to archive or delete"
			>
				{heading && (
					<Text style={styles.heading} accessibilityRole="header">
						{heading}
					</Text>
				)}
				<Text style={[styles.name, next && styles.nextName, complete && styles.doneName]} numberOfLines={2}>
					{habit.name}
				</Text>
				{(facts.length > 0 || streak > 1) && (
					<View style={styles.facts}>
						{streak > 1 && (
							<View style={styles.streak} accessible accessibilityLabel={`${streak} days in a row`}>
								<Ionicons name="flame" size={16} color="#FFB23E" />
								<Text style={styles.fact}>{streak}</Text>
							</View>
						)}
						{facts.length > 0 && <Text style={styles.fact}>{facts}</Text>}
					</View>
				)}
				{!!why && (
					<Animated.View entering={FadeIn.duration(260)}>
						<Text style={styles.why} numberOfLines={2}>
							{why}
						</Text>
					</Animated.View>
				)}
			</Pressable>

			<View style={styles.flower}>
				<Flower
					color={habit.color}
					icon={habit.icon || "checkmark-circle-outline"}
					done={done}
					target={target}
					next={next}
					xp={isToday ? (info?.reward ?? 0) : 0}
					label={`${habit.name}, ${done} of ${goal}${reward > 0 ? `, worth ${reward} XP` : ""}`}
					onPress={onToggle}
				/>
			</View>
		</Animated.View>
	);
}

/** The painting in daylight, seen through a circle that grows from the flower. */
function Colour({ source, width, share }: { source: ImageSourcePropType; width: number; share: number }) {
	const height = width * RATIO;
	const cx = width - 20 - FLOWER / 2;
	const cy = HILL + 60;
	const size = 2 * Math.hypot(cx, height);
	// Half done lets in half the light.
	const goal = share >= 1 ? 1 : share * 0.42;
	const open = useSharedValue(goal);
	const [settled, setSettled] = useState(goal);
	useEffect(() => {
		open.value = withTiming(goal, { duration: goal > open.value ? 900 : 380, easing: Easing.bezier(0.3, 0, 0.2, 1), reduceMotion: ReduceMotion.System }, (ok) => {
			if (ok) runOnJS(setSettled)(goal);
		});
	}, [goal, open]);

	const lens = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, open.value) }] }));
	const steady = useAnimatedStyle(() => ({ transform: [{ scale: 1 / Math.max(0.001, open.value) }] }));

	// At rest it's a plain picture, or none: cheaper than a clip per row.
	if (settled === goal && goal === 0) return null;
	if (settled === goal && goal === 1) return <Image source={source} style={{ position: "absolute", top: 0, left: 0, width, height }} fadeDuration={0} />;
	return (
		<Animated.View style={[{ position: "absolute", left: cx - size / 2, top: cy - size / 2, width: size, height: size, borderRadius: size / 2, overflow: "hidden" }, lens]} pointerEvents="none">
			<Animated.View style={[{ width: size, height: size }, steady]}>
				<Image source={source} style={{ position: "absolute", left: size / 2 - cx, top: size / 2 - cy, width, height }} fadeDuration={0} />
			</Animated.View>
		</Animated.View>
	);
}

const shade = { textShadowColor: "#050816B3", textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } } as const;
const styles = StyleSheet.create({
	place: { marginTop: -HILL, overflow: "hidden" },
	words: { position: "absolute", left: 0, right: FLOWER + 34, top: HILL, bottom: 0, paddingLeft: 20, justifyContent: "center" },
	heading: { fontSize: 14, fontWeight: "600", color: "#FFFFFF", opacity: 0.82, marginBottom: 3, ...shade },
	name: { fontSize: 21, lineHeight: 26, fontWeight: "700", letterSpacing: -0.4, color: "#FFFFFF", ...shade },
	nextName: { fontSize: 28, lineHeight: 33, letterSpacing: -0.7 },
	doneName: { fontSize: 19, lineHeight: 24 },
	facts: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 4 },
	streak: { flexDirection: "row", alignItems: "center", gap: 3 },
	fact: { fontSize: 14, lineHeight: 20, fontWeight: "500", color: "#FFFFFF", fontVariant: ["tabular-nums"], ...shade },
	why: { fontSize: 14, lineHeight: 20, color: "#FFFFFF", opacity: 0.88, marginTop: 5, ...shade },
	flower: { position: "absolute", right: 20, top: HILL, bottom: 0, justifyContent: "center" },
});
