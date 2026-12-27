import { PressableScale } from "@/src/components/PressableScale";
import type { CharacterId } from "@/src/constants/characters";
import { useDayPart } from "@/src/constants/scenes";
import { useLeagueStore } from "@/src/context/leagueStore";
import { useMoments } from "@/src/context/momentStore";
import type { Mood } from "@/src/context/reactionStore";
import { useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { dayNumber, StageId, XP } from "@/src/services/game/xp";
import { TIERS } from "@/src/services/leagueService";
import { Habit } from "@/src/types";
import { readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown, ReduceMotion, SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { XpBar } from "../BloomHero";
import { ART_RATIO } from "../CharacterArt";
import { LeagueCrest } from "../LeagueCrest";
import { LivingCharacter, useNear } from "../LivingCharacter";
import { LotusBloom } from "../LotusBloom";
import { World } from "../world/World";
import { XpGuide } from "../XpGuide";
import { HabitScroll, HILL } from "./HabitScroll";
import { CalmDoor } from "../calm/CalmDoor";
import { Quests } from "./Quests";

const SCENE_H = 404;
const ART_H = 270;
/** The week strip stands on the picture, above the first hill. */
const STRIP = 78;
const SHADE_H = 190;

interface Props {
	firstName: string;
	habits: Habit[];
	progress: (habitId: string, date: Date) => { done: number; target: number };
	onToggle: (habitId: string, date: Date) => void;
	onOpen: (habit: Habit) => void;
	onHold: (habit: Habit) => void;
	onAdd: () => void;
	onManage: () => void;
	refreshing: boolean;
	onRefresh: () => void;
}

const HELLO = { dawn: "Good morning", day: "Good afternoon", dusk: "Good evening", night: "Good evening" } as const;

/** Habits as one painted scroll: the light of the hour, a place for each habit, and the level it leads to. */
export function BloomHabits({ firstName, habits, progress, onToggle, onOpen, onHold, onAdd, onManage, refreshing, onRefresh }: Props) {
	const theme = useColors();
	const router = useRouter();
	const { width } = useWindowDimensions();
	const part = useDayPart();
	const game = useGameProgress();
	const show = useMoments((s) => s.show);
	const [offset, setOffset] = useState(0);
	const [guide, setGuide] = useState(false);

	const now = new Date();
	const dateAt = (back: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
	const date = dateAt(offset);
	const tally = (d: Date) => {
		let due = 0;
		let done = 0;
		for (const h of habits) {
			const p = progress(h.id, d);
			if (!p.target) continue;
			due++;
			if (p.done >= p.target) done++;
		}
		return { due, done };
	};
	const { due, done } = tally(date);
	const left = due - done;

	// The last petal of today opens the whole flower. Only after a tap here.
	const tapped = useRef(0);
	const wasLeft = useRef<number | null>(null);
	const todayTally = offset === 0 ? { due, done } : tally(dateAt(0));
	const todayLeft = todayTally.due - todayTally.done;
	useEffect(() => {
		if (wasLeft.current !== null && wasLeft.current > 0 && todayLeft === 0 && todayTally.due >= 2 && Date.now() - tapped.current < 5000) {
			const colors = habits.map((h) => h.color);
			const timer = setTimeout(() => show({ kind: "bloom", colors, xp: XP.fullBloom }), 650);
			wasLeft.current = todayLeft;
			return () => clearTimeout(timer);
		}
		wasLeft.current = todayLeft;
	}, [habits, show, todayLeft, todayTally.due]);

	// Pleased once the day is done; uneasy late in the evening with a streak about to break.
	const rest: Mood =
		todayTally.due > 0 && todayLeft === 0 ? "happy" : now.getHours() >= 21 && game.streak > 0 && !game.activeDays.has(dayNumber(now)) ? "worry" : "calm";

	const story =
		habits.length === 0
			? "Nothing here yet."
			: due === 0
				? "Nothing planned. Enjoy the view."
				: left === 0
					? "All done. Everything is in colour."
					: `${done ? `${done} done, ` : ""}${left} to go${offset === 0 ? "" : ` on ${date.toLocaleDateString(undefined, { weekday: "long" })}`}.`;

	const [painted, setPainted] = useState(0);
	const petals = habits.flatMap((h) => {
		const p = progress(h.id, date);
		return p.target || p.done ? [{ key: h.id, color: h.color, progress: Math.min(1, p.done / Math.max(1, p.target)) }] : [];
	});

	return (
		<>
			<World
				scene={part}
				edge={petals.length ? "none" : "bank"}
				painted={petals.length ? painted : 0}
				height={habits.length ? SCENE_H : 330}
				title={`${HELLO[part]}, ${firstName}`}
				subtitle={story}
				refreshing={refreshing}
				onRefresh={onRefresh}
				corner={
					<Pressable onPress={onManage} style={styles.manage} hitSlop={6} accessibilityRole="button" accessibilityLabel="All habits">
						<Ionicons name="albums-outline" size={23} color="#FFFFFF" />
					</Pressable>
				}
				stage={(scroll) => (
					<>
						<Figure scroll={scroll} character={game.character.id} stage={game.stage.id} rest={rest} />
						<Shade width={width} />
						<View style={[styles.badges, { bottom: habits.length ? STRIP + HILL + 14 : 74 }]}>
							<Streak days={game.streak} shields={game.shields} onPress={() => setGuide(true)} />
							<League onPress={() => router.push("/(tabs)/league" as any)} />
						</View>
						{habits.length > 0 && (
							<View style={[styles.week, { bottom: petals.length ? HILL + 6 : 44 }]}>
								{[6, 5, 4, 3, 2, 1, 0].map((back) => {
									const d = dateAt(back);
									return <Day key={back} date={d} {...tally(d)} on={back === offset} onPress={() => setOffset(back)} />;
								})}
							</View>
						)}
					</>
				)}
			>
				{habits.length === 0 ? (
					<View style={styles.empty}>
						<Text style={[styles.emptyTitle, { color: theme.text }]}>Plant the first one</Text>
						<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
							Each habit gets its own place here, asleep in moonlight. Finish it and the colour comes in.
						</Text>
						<PressableScale onPress={onAdd} style={[styles.emptyButton, { backgroundColor: theme.primary }]} accessibilityRole="button">
							<Text style={{ fontSize: 16, fontWeight: "700", color: readableOn(theme.primary) }}>Choose a habit</Text>
						</PressableScale>
					</View>
				) : (
					<>
						<HabitScroll
							habits={habits}
							date={date}
							isToday={offset === 0}
							today={game.perHabit}
							progress={progress}
							onToggle={(h) => {
								if (offset === 0) tapped.current = Date.now();
								onToggle(h.id, date);
							}}
							onOpen={onOpen}
							onHold={onHold}
							onHeight={setPainted}
						/>
						{petals.length > 0 && <Shore width={width} ground={theme.background} />}

						{/* Where the scroll ends: today's flower, and the level it feeds. */}
						<View style={{ height: 170 }}>
							<LotusBloom petals={petals} width={width} height={170} length={150} ground={theme.background} />
						</View>
						<Pressable style={styles.level} onPress={() => setGuide(true)} accessibilityRole="button" accessibilityHint="Explains how XP works">
							<Text style={[styles.levelName, { color: theme.text }]}>
								Level {game.level}, {game.stage.name}
							</Text>
							<XpBar into={game.into} need={game.need} theme={theme} />
							<View style={styles.levelFacts}>
								<Text style={[styles.small, { color: theme.textSecondary }]}>
									{game.need - game.into} XP to level {game.level + 1}
									{game.todayXp > 0 ? `, ${game.todayXp} earned today` : ""}
								</Text>
								<Text style={[styles.small, { color: theme.primary, fontWeight: "600" }]}>How XP works</Text>
							</View>
						</Pressable>
						<Quests theme={theme} />
						<View style={{ marginTop: 16 }}>
							<CalmDoor />
						</View>
					</>
				)}
			</World>
			<XpGuide visible={guide} onClose={() => setGuide(false)} />
		</>
	);
}

/** Night at the foot of the picture, so the days read on any scene. */
function Shade({ width }: { width: number }) {
	return (
		<Svg width={width} height={SHADE_H} style={{ position: "absolute", bottom: 0, left: 0 }} pointerEvents="none">
			<Defs>
				<LinearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
					<Stop offset={0} stopColor="#070B1C" stopOpacity={0} />
					<Stop offset={0.5} stopColor="#070B1C" stopOpacity={0.72} />
					<Stop offset={1} stopColor="#070B1C" stopOpacity={0.92} />
				</LinearGradient>
			</Defs>
			<Rect width={width} height={SHADE_H} fill="url(#foot)" />
		</Svg>
	);
}

/** The page rises over the last place like one more hill. */
function Shore({ width: w, ground }: { width: number; ground: string }) {
	return (
		<Svg width={w} height={HILL + 1} style={{ marginTop: -HILL, marginBottom: 6 }} pointerEvents="none">
			<Path d={`M0 ${HILL + 1}V18C${w * 0.22} -4 ${w * 0.45} 2 ${w * 0.62} 14S${w * 0.9} 26 ${w} 8V${HILL + 1}Z`} fill={ground} />
		</Svg>
	);
}

/** Stands on the near bank and moves slower than the page. */
function Figure({ scroll, character, stage, rest }: { scroll: SharedValue<number>; character: CharacterId; stage: StageId; rest: Mood }) {
	const { width } = useWindowDimensions();
	const focused = useIsFocused();
	const near = useNear(scroll, 130);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.value) * 0.18 }] }));
	return (
		<Animated.View style={[{ position: "absolute", bottom: 0, right: -8, width: ART_H * ART_RATIO, height: ART_H, maxWidth: width * 0.62 }, style]} pointerEvents="box-none">
			<Animated.View key={`${character}-${stage}`} pointerEvents="box-none" entering={FadeInDown.duration(480).reduceMotion(ReduceMotion.System)}>
				<LivingCharacter character={character} stage={stage} height={ART_H} rest={rest} active={focused && near} stands touchable label="Your character" />
			</Animated.View>
		</Animated.View>
	);
}

function Streak({ days, shields, onPress }: { days: number; shields: number; onPress: () => void }) {
	if (days < 1) return null;
	return (
		<Pressable onPress={onPress} hitSlop={8} style={styles.badge} accessibilityRole="button" accessibilityLabel={`${days} day streak, ${shields} shields`}>
			<Ionicons name="flame" size={26} color="#FFB23E" />
			<Text style={styles.badgeText}>{days}</Text>
			{Array.from({ length: shields }, (_, i) => (
				<Ionicons key={i} name="shield" size={16} color="#9FE8FF" />
			))}
		</Pressable>
	);
}

function League({ onPress }: { onPress: () => void }) {
	const { status, table } = useLeagueStore();
	if (status !== "in" && status !== "out") return null;
	const me = table?.members.find((m) => m.me);
	return (
		<Pressable onPress={onPress} hitSlop={8} style={styles.badge} accessibilityRole="button" accessibilityLabel={me ? `${TIERS[table!.tier]} league, place ${me.place}` : "Join the weekly league"}>
			<LeagueCrest tier={table?.tier ?? 0} size={28} />
			<Text style={styles.badgeText}>{me ? `#${me.place}` : "League"}</Text>
		</Pressable>
	);
}

const R = 17;
const ROUND = 2 * Math.PI * R;

/** A day in the week strip. The ring closes as that day's habits get done. */
function Day({ date, due, done, on, onPress }: { date: Date; due: number; done: number; on: boolean; onPress: () => void }) {
	const share = due ? done / due : 0;
	return (
		<Pressable
			onPress={onPress}
			style={styles.day}
			accessibilityRole="button"
			accessibilityState={{ selected: on }}
			accessibilityLabel={`${date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}, ${done} of ${due} done`}
		>
			<Text style={{ fontSize: 13, fontWeight: on ? "700" : "500", color: "#FFFFFF", opacity: on ? 1 : 0.8 }}>
				{date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 2)}
			</Text>
			<View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
				<Svg width={40} height={40} style={StyleSheet.absoluteFill}>
					<Circle cx={20} cy={20} r={R} fill={on ? "#FFFFFF" : "none"} stroke="#FFFFFF" strokeOpacity={on ? 1 : 0.28} strokeWidth={2.5} />
					{share > 0 && (
						<Circle
							cx={20}
							cy={20}
							r={R}
							fill="none"
							stroke="#FFC94D"
							strokeWidth={3.5}
							strokeLinecap="round"
							strokeDasharray={`${ROUND * share} ${ROUND}`}
							transform="rotate(-90 20 20)"
						/>
					)}
				</Svg>
				<Text style={{ fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"], color: on ? "#0B1026" : "#FFFFFF" }}>
					{date.getDate()}
				</Text>
			</View>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	manage: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginTop: -4 },
	badges: { position: "absolute", left: 20, gap: 10, alignItems: "flex-start" },
	badge: { flexDirection: "row", alignItems: "center", gap: 6 },
	badgeText: {
		fontSize: 21,
		fontWeight: "800",
		color: "#FFFFFF",
		fontVariant: ["tabular-nums"],
		textShadowColor: "#070B1CCC",
		textShadowRadius: 8,
		textShadowOffset: { width: 0, height: 1 },
	},
	week: { position: "absolute", left: 14, right: 14, flexDirection: "row", justifyContent: "space-between" },
	day: { alignItems: "center", gap: 4, minWidth: 44 },
	level: { paddingHorizontal: 20, paddingTop: 16 },
	levelName: { fontSize: 20, fontWeight: "700", marginBottom: 10 },
	levelFacts: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginTop: 8 },
	small: { fontSize: 14, lineHeight: 20, fontVariant: ["tabular-nums"], flexShrink: 1 },
	empty: { paddingHorizontal: 24, paddingTop: 10 },
	emptyTitle: { fontSize: 24, fontWeight: "700" },
	emptyText: { fontSize: 16, lineHeight: 24, marginTop: 6 },
	emptyButton: { height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", marginTop: 20 },
});
