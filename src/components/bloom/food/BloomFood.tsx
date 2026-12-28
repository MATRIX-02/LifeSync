import { labelOn } from "@/src/utils/color";
import { Alert } from "@/src/components/CustomAlert";
import { PressableScale } from "@/src/components/PressableScale";
import type { SubTab } from "@/src/components/workout/nutriplan/types";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { react } from "@/src/context/reactionStore";
import { useColors } from "@/src/context/themeContext";
import type { FoodItem, MealType } from "@/src/types/nutrition";
import { tick } from "@/src/utils/haptic";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Doors } from "../open";
import { Head } from "../train/BloomTrain";
import { World } from "../world/World";
import { BOWL, Bowl, GLASS, Glass, MACRO, Macro } from "./Table";

const SCENE_H = 430;
const CUP = 250;
const SLOTS: { type: MealType; label: string; icon: string }[] = [
	{ type: "breakfast", label: "Breakfast", icon: "sunny-outline" },
	{ type: "lunch", label: "Lunch", icon: "restaurant-outline" },
	{ type: "dinner", label: "Dinner", icon: "moon-outline" },
	{ type: "snack", label: "Snacks", icon: "nutrition-outline" },
];

export interface Meal {
	id: string;
	mealType: MealType;
	foods?: { foodName: string }[];
	nutrition?: { calories?: number };
	totalNutrition?: { calories?: number };
}

interface Props {
	nav: ReactNode;
	water: number;
	summary: {
		waterGoal: number;
		totalCalories: number;
		calorieGoal: number;
		totalProtein: number;
		proteinGoal: number;
		totalCarbs: number;
		carbGoal: number;
		totalFat: number;
		fatGoal: number;
	};
	meals: Meal[];
	ideas: FoodItem[];
	fast: { elapsedHours: number; remainingHours: number } | null;
	reminder: string;
	onWater: (ml: number) => Promise<void>;
	onUndoWater: () => Promise<void>;
	onOtherAmount: () => void;
	onMeal: (type: MealType) => void;
	onIdea: (food: FoodItem) => void;
	onDeleteMeal: (id: string) => void;
	onGoals: () => void;
	onPart: (part: SubTab) => void;
}

const n = (v: number) => Math.round(v).toLocaleString();
export const hours = (h: number) => {
	const m = Math.max(0, Math.round(h * 60));
	return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
};

/** Food is a table by the window: what you drank is in the glass, what you ate is in the bowl. */
export function BloomFood(p: Props) {
	const theme = useColors();
	const s = p.summary;
	const level = s.waterGoal > 0 ? p.water / s.waterGoal : 0;
	const eaten = s.calorieGoal > 0 ? s.totalCalories / s.calorieGoal : 0;
	const cups = Math.ceil(Math.max(0, s.waterGoal - p.water) / CUP);

	const [added, setAdded] = useState<number | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
	const drink = async (ml: number) => {
		tick();
		await p.onWater(ml);
		// The glass that reaches the goal is worth more than the ones before it.
		const goal = s.waterGoal;
		react(goal > 0 && p.water < goal && p.water + ml >= goal ? "joy" : p.water + ml < goal ? "happy" : "calm");
		setAdded(ml);
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => setAdded(null), 5000);
	};
	const undo = async () => {
		setAdded(null);
		await p.onUndoWater();
		react("calm");
	};

	const title = p.fast
		? `Fasting, ${hours(p.fast.elapsedHours)} in`
		: level <= 0 && eaten <= 0
			? "The table is set"
			: cups > 0
				? `${cups} ${cups === 1 ? "glass" : "glasses"} to go`
				: eaten >= 0.9
					? "Well fed today"
					: "Plenty of water today";
	const subtitle = p.fast
		? `${hours(p.fast.remainingHours)} left. Water is fine`
		: eaten > 0
			? `${n(s.totalCalories)} of ${n(s.calorieGoal)} kcal in the bowl`
			: "Tap the glass when you drink, the bowl when you eat";

	const hour = new Date().getHours();
	const now: MealType = hour < 11 ? "breakfast" : hour < 16 ? "lunch" : hour < 18 ? "snack" : "dinner";
	const macros: { key: Macro; label: string; got: number; goal: number }[] = [
		{ key: "protein", label: "Protein", got: s.totalProtein, goal: s.proteinGoal },
		{ key: "carbs", label: "Carbs", got: s.totalCarbs, goal: s.carbGoal },
		{ key: "fat", label: "Fat", got: s.totalFat, goal: s.fatGoal },
	];

	return (
		<World
			scene="kitchen"
			edge="shelf"
			height={SCENE_H}
			title={title}
			subtitle={subtitle}
			nav={p.nav}
			stage={(scroll) => (
				<Stage
					scroll={scroll}
					level={level}
					eaten={eaten}
					macros={{ protein: s.totalProtein, carbs: s.totalCarbs, fat: s.totalFat }}
					onGlass={() => drink(CUP)}
					onBowl={() => p.onMeal(now)}
				/>
			)}
		>
			<View style={styles.drink}>
				<View style={{ flex: 1 }}>
					<Text style={[styles.big, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
						{n(p.water)} ml
					</Text>
					{added ? (
						<Pressable onPress={undo} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Added ${added} millilitres. Undo`}>
							<Text style={[styles.meta, { color: theme.textSecondary }]}>
								Added {added}. <Text style={{ color: theme.primary, fontWeight: "700" }}>Undo</Text>
							</Text>
						</Pressable>
					) : (
						<Text style={[styles.meta, { color: theme.textSecondary }]}>of {n(s.waterGoal)} ml</Text>
					)}
				</View>
				<Drop size={50} text="250" label="Add a glass, 250 millilitres" color={theme.info} onPress={() => drink(250)} />
				<Drop size={60} text="500" label="Add a bottle, 500 millilitres" color={theme.info} onPress={() => drink(500)} />
				<Drop size={50} icon="add" label="Add another amount" color={theme.info} onPress={p.onOtherAmount} />
			</View>

			<Head text="In the bowl" action="Goals" onAction={p.onGoals} />
			<View style={styles.macros}>
				{macros.map((m) => (
					<View key={m.key} style={{ flex: 1 }} accessible accessibilityLabel={`${m.label}: ${n(m.got)} of ${n(m.goal)} grams`}>
						<Text style={{ fontSize: 17, fontWeight: "700", color: theme.text, fontVariant: ["tabular-nums"] }}>
							{n(m.got)}
							<Text style={{ fontWeight: "500", color: theme.textSecondary }}>/{n(m.goal)} g</Text>
						</Text>
						<View style={[styles.track, { backgroundColor: theme.surfaceLight }]}>
							<View style={{ width: `${Math.min(100, m.goal > 0 ? (100 * m.got) / m.goal : 0)}%`, height: 8, borderRadius: 4, backgroundColor: MACRO[m.key], borderWidth: m.got > 0 ? 1 : 0, borderColor: "#00000026" }} />
						</View>
						<Text style={{ fontSize: 13, color: theme.textSecondary }}>{m.label}</Text>
					</View>
				))}
			</View>

			{SLOTS.map((slot) => {
				const meals = p.meals.filter((m) => m.mealType === slot.type);
				const kcal = meals.reduce((sum, m) => sum + (m.nutrition?.calories || m.totalNutrition?.calories || 0), 0);
				return (
					<View key={slot.type}>
						<PressableScale onPress={() => p.onMeal(slot.type)} pressedScale={0.98} style={styles.slot} accessibilityRole="button" accessibilityLabel={`Add to ${slot.label.toLowerCase()}`}>
							<Ionicons name={slot.icon as any} size={23} color={meals.length ? theme.primary : theme.textMuted} />
							<Text style={{ flex: 1, fontSize: 17, fontWeight: "600", color: theme.text }}>{slot.label}</Text>
							{kcal > 0 && <Text style={{ fontSize: 15, color: theme.textSecondary, fontVariant: ["tabular-nums"] }}>{n(kcal)} kcal</Text>}
							<Ionicons name="add" size={22} color={theme.primary} />
						</PressableScale>
						{meals.map((m) => (
							<View key={m.id} style={styles.meal}>
								<Text style={[styles.meta, { flex: 1, color: theme.textSecondary }]}>{m.foods?.map((f) => f.foodName).join(", ") || "Meal"}</Text>
								<Pressable
									onPress={() =>
										Alert.alert("Remove this meal?", "It will be taken out of today.", [
											{ text: "Keep", style: "cancel" },
											{ text: "Remove", style: "destructive", onPress: () => p.onDeleteMeal(m.id) },
										])
									}
									hitSlop={14}
									accessibilityRole="button"
									accessibilityLabel="Remove this meal"
								>
									<Ionicons name="close" size={17} color={theme.textMuted} />
								</Pressable>
							</View>
						))}
					</View>
				);
			})}

			{p.ideas.length > 0 && (
				<>
					<Head text="Good with today" />
					{p.ideas.slice(0, 3).map((f) => (
						<PressableScale key={f.id} onPress={() => p.onIdea(f)} pressedScale={0.98} style={styles.idea} accessibilityRole="button">
							<Text style={{ flex: 1, fontSize: 16, fontWeight: "500", color: theme.text }} numberOfLines={1}>
								{f.name}
							</Text>
							<Text style={{ fontSize: 14, color: theme.textSecondary, fontVariant: ["tabular-nums"] }}>{n(f.nutrition.calories)} kcal</Text>
							<Ionicons name="add" size={20} color={theme.primary} />
						</PressableScale>
					))}
				</>
			)}

			<Doors
				items={[
					{ label: "Water", icon: "water-outline", hint: p.reminder, onPress: () => p.onPart("water") },
					{ label: "Fasting", icon: "timer-outline", hint: p.fast ? `${hours(p.fast.remainingHours)} to go` : "Start a fasting window", onPress: () => p.onPart("fasting") },
					{ label: "Gut health", icon: "leaf-outline", hint: "Note how your stomach feels", onPress: () => p.onPart("gut") },
					{ label: "Food insights", icon: "analytics-outline", hint: "What your week of meals adds up to", onPress: () => p.onPart("insights") },
				]}
			/>
		</World>
	);
}

function Stage({
	scroll,
	level,
	eaten,
	macros,
	onGlass,
	onBowl,
}: {
	scroll: SharedValue<number>;
	level: number;
	eaten: number;
	macros: Record<Macro, number>;
	onGlass: () => void;
	onBowl: () => void;
}) {
	const { width } = useWindowDimensions();
	const near = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.value) * 0.14 }] }));
	const gap = Math.min(34, (width - GLASS.w - BOWL.w) / 3);
	return (
		<Animated.View style={[styles.stage, { gap }, near]}>
			<View style={{ alignItems: "center" }}>
				<View style={[styles.shadow, { width: GLASS.w + 14 }]} />
				<PressableScale onPress={onGlass} pressedScale={0.95} accessibilityRole="button" accessibilityLabel={`Glass, ${Math.round(level * 100)} percent of today's water`} accessibilityHint="Adds a glass">
					<Glass level={level} />
				</PressableScale>
			</View>
			<View style={{ alignItems: "center" }}>
				<View style={[styles.shadow, { width: 170 }]} />
				<PressableScale onPress={onBowl} pressedScale={0.96} accessibilityRole="button" accessibilityLabel={`Bowl, ${Math.round(eaten * 100)} percent of today's food`} accessibilityHint="Adds a meal">
					<Bowl share={eaten} macros={macros} />
				</PressableScale>
			</View>
		</Animated.View>
	);
}

/** The shape of this place: a drop. */
function Drop({ size, text, icon, label, color, onPress }: { size: number; text?: string; icon?: string; label: string; color: string; onPress: () => void }) {
	const h = size * 1.24;
	return (
		<PressableScale onPress={onPress} pressedScale={0.92} accessibilityRole="button" accessibilityLabel={label} style={{ width: size, height: h, alignItems: "center", justifyContent: "flex-end" }}>
			<Svg width={size} height={h} viewBox="0 0 50 62" style={StyleSheet.absoluteFill}>
				<Path d="M25 1C31 13 49 23 49 38A24 23.500 0 0 1 1 38C1 23 19 13 25 1Z" fill={color} />
			</Svg>
			<View style={{ height: size * 0.92, justifyContent: "center" }}>
				{icon ? <Ionicons name={icon as any} size={24} color={labelOn(color)} /> : <Text style={{ fontSize: 15, fontWeight: "800", color: labelOn(color), fontVariant: ["tabular-nums"] }}>{text}</Text>}
			</View>
		</PressableScale>
	);
}

const styles = StyleSheet.create({
	stage: { position: "absolute", left: 0, right: 0, bottom: 52, flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
	shadow: { position: "absolute", bottom: -7, height: 18, borderRadius: 40, backgroundColor: "#160C10", opacity: 0.45 },
	drink: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 20, marginTop: 4 },
	big: { fontFamily: BLOOM_DISPLAY, fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
	meta: { fontSize: 15, lineHeight: 21, fontVariant: ["tabular-nums"] },
	macros: { flexDirection: "row", gap: 18, paddingHorizontal: 20, marginTop: 4, marginBottom: 12 },
	track: { height: 8, borderRadius: 4, marginTop: 7, marginBottom: 5 },
	slot: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 54, paddingHorizontal: 20 },
	meal: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingLeft: 57, paddingRight: 22, paddingBottom: 10, marginTop: -6 },
	idea: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 20 },
});
