import { PressableScale } from "@/src/components/PressableScale";
import { useColors } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { longestRest, muscleHeat, recentSessions } from "@/src/services/game/training";
import { dayNumber } from "@/src/services/game/xp";
import type { WorkoutPlan } from "@/src/context/workoutStoreDB/types";
import { labelOn, mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { BODY_RATIO, BodyModel, Heat } from "../body/BodyModel";
import { World } from "../world/World";
import { Slant, SlantBar } from "./slant";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";

const SCENE_H = 500;

interface Props {
	nav: ReactNode;
	next?: WorkoutPlan;
	onStart: (plan?: WorkoutPlan) => void;
	onResume: () => void;
	onPlans: () => void;
	onHistory: () => void;
	onProgress: () => void;
	onExercises: () => void;
	onRest: () => void;
	onWeight: () => void;
	refreshing: boolean;
	onRefresh: () => void;
}

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** FitZone built around one thing: your body, and what it needs next. */
export function BloomTrain(p: Props) {
	const theme = useColors();
	const { workoutPlans, workoutSessions, currentSession, fitnessProfile } = useWorkoutStore();
	const sex = fitnessProfile?.gender === "female" ? "female" : "male";
	const unit = fitnessProfile?.weightUnit || "kg";

	const week = recentSessions(workoutSessions, 7);
	const heat = muscleHeat(week);
	const rest = longestRest(workoutSessions);

	const today = dayNumber(new Date());
	const monday = today - ((new Date().getDay() + 6) % 7);
	const trained = new Set(recentSessions(workoutSessions, 7).map((s) => dayNumber(s.date)));
	const thisWeek = [...trained].filter((d) => d >= monday).length;
	const goal = fitnessProfile?.weeklyWorkoutGoal || 0;

	const title = currentSession ? "You're mid-workout" : trained.has(today) ? "Trained today" : rest && rest.days >= 3 ? `${rest.name}, today?` : "Ready when you are";
	const subtitle = currentSession
		? currentSession.name
		: rest && rest.days >= 3 && !trained.has(today)
			? `${rest.days} days since you last trained ${rest.name.toLowerCase()}`
			: week.length
				? `${week.length} ${week.length === 1 ? "workout" : "workouts"} in the last 7 days`
				: "Muscles light up here as you train them";

	const lead = currentSession ?? p.next;
	const others = workoutPlans.filter((w) => w.id !== p.next?.id).slice(0, 4);
	const recent = workoutSessions.filter((s) => s.isCompleted !== false).slice(0, 3);
	const ink = labelOn(theme.primary) === "#FFFFFF" ? "#FFFFFF" : mix(theme.primary, "#000000", 0.8);

	return (
		<World
			scene="hall"
			edge="slash"
			height={SCENE_H}
			title={title}
			subtitle={subtitle}
			nav={p.nav}
			refreshing={p.refreshing}
			onRefresh={p.onRefresh}
			stage={(scroll) => <Bodies scroll={scroll} sex={sex} heat={heat} onPress={p.onProgress} />}
		>
			<View style={styles.lead}>
				<Text style={[styles.leadName, { color: theme.text }]} numberOfLines={2}>
					{lead?.name ?? "Quick workout"}
				</Text>
				<Text style={[styles.meta, { color: theme.textSecondary }]}>
					{currentSession
						? `${currentSession.exercises.length} exercises so far`
						: p.next
							? `${p.next.estimatedDuration} min, ${p.next.exercises.length} exercises`
							: "Add exercises as you go"}
				</Text>
				<PressableScale onPress={() => (currentSession ? p.onResume() : p.onStart(p.next))} pressedScale={0.97} accessibilityRole="button" style={styles.start}>
					<SlantBar color={theme.primary} />
					<Ionicons name="play" size={20} color={ink} />
					<Text style={{ fontSize: 18, fontWeight: "800", color: ink }}>{currentSession ? "Continue" : "Start"}</Text>
				</PressableScale>
			</View>

			<View style={styles.week} accessible accessibilityLabel={`${thisWeek} training days this week${goal ? ` of ${goal}` : ""}`}>
				<View style={{ flexDirection: "row", gap: 3, flex: 1 }}>
					{DAYS.map((d, i) => {
						const day = monday + i;
						const on = trained.has(day);
						return (
							<View key={i} style={{ alignItems: "center", gap: 7 }}>
								<Slant width={26} height={38} color={on ? theme.warning : theme.surfaceLight} />
								<Text style={{ fontSize: 13, fontWeight: day === today ? "800" : "500", color: day === today ? theme.text : theme.textSecondary }}>{d}</Text>
							</View>
						);
					})}
				</View>
				<View style={{ alignItems: "flex-end" }}>
					<Text style={[styles.weekCount, { color: theme.text }]}>
						{thisWeek}
						{goal > 0 && <Text style={{ color: theme.textSecondary }}>/{goal}</Text>}
					</Text>
					<Text style={{ fontSize: 14, color: theme.textSecondary }}>this week</Text>
				</View>
			</View>

			<Head text={workoutPlans.length ? "Or train something else" : "Plans"} action="All plans" onAction={p.onPlans} />
			{others.map((plan) => (
				<Row key={plan.id} onPress={() => p.onStart(plan)} label={`Start ${plan.name}`}>
					<Slash color={plan.color || theme.primary} icon={plan.icon || "barbell"} />
					<View style={{ flex: 1 }}>
						<Text style={[styles.rowName, { color: theme.text }]} numberOfLines={1}>
							{plan.name}
						</Text>
						<Text style={[styles.meta, { color: theme.textSecondary }]}>
							{plan.estimatedDuration} min, {plan.exercises.length} exercises
						</Text>
					</View>
					<Ionicons name="play-outline" size={20} color={theme.textSecondary} />
				</Row>
			))}
			{p.next && !currentSession && (
				<Row onPress={() => p.onStart(undefined)} label="Start without a plan">
					<Slash color={theme.textMuted} icon="flash" />
					<Text style={[styles.rowName, { color: theme.text, flex: 1 }]}>Start without a plan</Text>
					<Ionicons name="play-outline" size={20} color={theme.textSecondary} />
				</Row>
			)}
			{workoutPlans.length === 0 && (
				<Row onPress={p.onPlans} label="Make your first plan">
					<Slash color={theme.primary} icon="add" />
					<Text style={[styles.rowName, { color: theme.text, flex: 1 }]}>Make your first plan</Text>
				</Row>
			)}

			{recent.length > 0 && (
				<>
					<Head text="Behind you" action="All workouts" onAction={p.onHistory} />
					{recent.map((s) => (
						<View key={s.id} style={styles.past}>
							<Text style={[styles.pastDay, { color: theme.textSecondary }]}>
								{new Date(s.date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
							</Text>
							<Text style={[styles.pastName, { color: theme.text }]} numberOfLines={1}>
								{s.name}
							</Text>
							<Text style={[styles.pastFact, { color: theme.textSecondary }]}>
								{s.totalVolume >= 1000 ? `${(s.totalVolume / 1000).toFixed(1)}k ${unit}` : `${s.duration} min`}
							</Text>
						</View>
					))}
				</>
			)}

			<Head text="In your kit" />
			<View style={styles.kit}>
				{(
					[
						["Exercises", "search", p.onExercises],
						["Rest timer", "timer", p.onRest],
						["Log weight", "scale", p.onWeight],
					] as const
				).map(([label, icon, run]) => (
					<Pressable key={label} onPress={run} style={styles.tool} accessibilityRole="button">
						<Ionicons name={`${icon}-outline` as any} size={24} color={theme.primary} />
						<Text style={{ fontSize: 14, fontWeight: "600", color: theme.text }}>{label}</Text>
					</Pressable>
				))}
			</View>
		</World>
	);
}

/** Front view leads; the back stands behind it, smaller. */
function Bodies({ scroll, sex, heat, onPress }: { scroll: SharedValue<number>; sex: "male" | "female"; heat: Heat; onPress: () => void }) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const near = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.value) * 0.12 }] }));
	const far = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.value) * 0.26 }] }));
	const front = 368;
	const back = 316;
	return (
		<Pressable onPress={onPress} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityHint="Opens your progress">
			<Animated.View style={[{ position: "absolute", bottom: 34, left: width * 0.62 - (back * BODY_RATIO) / 2 + 26 }, far]}>
				<BodyModel sex={sex} view="back" heat={heat} height={back} theme={theme} />
			</Animated.View>
			<Animated.View style={[{ position: "absolute", bottom: 14, left: width * 0.33 - (front * BODY_RATIO) / 2 }, near]}>
				<BodyModel sex={sex} view="front" heat={heat} height={front} theme={theme} alive />
			</Animated.View>
		</Pressable>
	);
}

function Slash({ color, icon }: { color: string; icon: string }) {
	return (
		<View style={{ width: 46, height: 40, alignItems: "center", justifyContent: "center" }}>
			<View style={StyleSheet.absoluteFill}>
				<Slant width={46} height={40} color={color} />
			</View>
			<Ionicons name={icon as any} size={19} color={readableOn(color) === "#FFFFFF" ? "#FFFFFF" : mix(color, "#000000", 0.75)} />
		</View>
	);
}

export function Head({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
	const theme = useColors();
	return (
		<View style={styles.head}>
			<Text style={[styles.h, { color: theme.text }]} accessibilityRole="header">
				{text}
			</Text>
			{action && (
				<Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
					<Text style={{ fontSize: 15, fontWeight: "600", color: theme.primary }}>{action}</Text>
				</Pressable>
			)}
		</View>
	);
}

function Row({ children, onPress, label }: { children: ReactNode; onPress: () => void; label: string }) {
	return (
		<PressableScale onPress={onPress} pressedScale={0.98} style={styles.row} accessibilityRole="button" accessibilityLabel={label}>
			{children}
		</PressableScale>
	);
}

const styles = StyleSheet.create({
	lead: { paddingHorizontal: 20 },
	leadName: { fontFamily: BLOOM_DISPLAY, fontSize: 29, lineHeight: 34, letterSpacing: -0.8 },
	meta: { fontSize: 15, lineHeight: 21, fontVariant: ["tabular-nums"] },
	start: { height: 58, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16 },
	week: { flexDirection: "row", alignItems: "center", paddingHorizontal: 26, marginTop: 28 },
	weekCount: { fontFamily: BLOOM_DISPLAY, fontSize: 30, lineHeight: 34, letterSpacing: -0.8 },
	head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 20, marginTop: 32, marginBottom: 6 },
	h: { fontSize: 20, fontWeight: "700" },
	row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 62, paddingHorizontal: 18 },
	rowName: { fontSize: 17, fontWeight: "600" },
	past: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: 20 },
	pastDay: { width: 62, fontSize: 14, fontVariant: ["tabular-nums"] },
	pastName: { flex: 1, fontSize: 16, fontWeight: "500" },
	pastFact: { fontSize: 14, fontVariant: ["tabular-nums"] },
	kit: { flexDirection: "row", paddingHorizontal: 12, marginTop: 4 },
	tool: { flex: 1, alignItems: "center", gap: 6, minHeight: 64, justifyContent: "center" },
});
