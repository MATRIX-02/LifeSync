import { Alert } from "@/src/components/CustomAlert";
import { PremiumFeatureGate } from "@/src/components/PremiumFeatureGate";
import { PressableScale } from "@/src/components/PressableScale";
import { FASTING_PRESETS } from "@/src/components/workout/nutriplan/constants";
import NutritionAIInsights from "@/src/components/workout/nutriplan/NutritionAIInsights";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useNutritionStore } from "@/src/context/nutritionStoreDB";
import { useColors } from "@/src/context/themeContext";
import { getPrebioticFoods, getProbioticFoods } from "@/src/data/mealDatabase";
import type { FastingType } from "@/src/types/nutrition";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { petalPath } from "../LotusBloom";
import { Head } from "../train/BloomTrain";
import { hours } from "./BloomFood";
import { MACRO } from "./Table";

const time = (d: Date | string) => new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const day = (d: Date | string) => new Date(d).toLocaleDateString([], { day: "numeric", month: "short" });
const n = (v: number) => Math.round(v).toLocaleString();

function Page({ children }: { children: ReactNode }) {
	return (
		<ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
			{children}
		</ScrollView>
	);
}

function Main({ label, icon, onPress, quiet }: { label: string; icon: string; onPress: () => void; quiet?: boolean }) {
	const theme = useColors();
	const ink = quiet ? theme.text : readableOn(theme.primary);
	return (
		<PressableScale onPress={onPress} pressedScale={0.97} accessibilityRole="button" style={[styles.main, { backgroundColor: quiet ? theme.surfaceLight : theme.primary }]}>
			<Ionicons name={icon as any} size={20} color={ink} />
			<Text style={{ fontSize: 17, fontWeight: "700", color: ink }}>{label}</Text>
		</PressableScale>
	);
}

// ---- Fasting: the sun's way across the sky -----------------------------------

interface FastingProps {
	fast: { elapsedHours: number; remainingHours: number; progress: number } | null;
	type: FastingType;
	setType: (t: FastingType) => void;
	custom: number;
	setCustom: (h: number) => void;
	onStart: () => void;
	onEnd: () => void;
}

export function FastingPage(p: FastingProps) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const started = useNutritionStore((s) => s.currentFasting?.startTime);
	const past = useNutritionStore((s) => s.fastingLogs).filter((f) => f.completed && f.endTime).slice(0, 7);
	// The numbers move while you watch.
	const [, tick] = useState(0);
	useEffect(() => {
		const t = setInterval(() => tick((v) => v + 1), 30000);
		return () => clearInterval(t);
	}, []);

	const preset = FASTING_PRESETS.find((f) => f.type === p.type);
	const planned = p.type === "custom" ? p.custom : (preset?.hours ?? 16);
	const from = p.fast && started ? new Date(started) : new Date();
	const to = new Date(p.fast ? Date.now() + p.fast.remainingHours * 3600000 : from.getTime() + planned * 3600000);
	const share = p.fast ? Math.min(1, p.fast.progress / 100) : 0;
	const over = p.fast && p.fast.remainingHours <= 0;

	const r = Math.min(168, (width - 72) / 2);
	const [cx, cy] = [width / 2, r + 26];
	const at = (t: number) => [cx - r * Math.cos(Math.PI * t), cy - r * Math.sin(Math.PI * t)];
	const [sx, sy] = at(share);
	const arc = (t: number) => `M${cx - r} ${cy}A${r} ${r} 0 0 1 ${at(t).join(" ")}`;
	const longest = Math.max(1, ...past.map((f) => (new Date(f.endTime!).getTime() - new Date(f.startTime).getTime()) / 3600000));

	return (
		<Page>
			<View style={{ height: cy + 44 }}>
				<Svg width={width} height={cy + 20}>
					<Path d={arc(1)} stroke={theme.surfaceLight} strokeWidth={14} strokeLinecap="round" fill="none" />
					{share > 0 && <Path d={arc(share)} stroke={theme.warning} strokeWidth={14} strokeLinecap="round" fill="none" />}
					<Circle cx={sx} cy={sy} r={21} fill={theme.background} />
					<Circle cx={sx} cy={sy} r={16} fill={p.fast ? theme.warning : theme.textMuted} />
					{Array.from({ length: 8 }, (_, i) => {
						const a = (i * Math.PI) / 4;
						return p.fast ? <Line key={i} x1={sx + 20 * Math.cos(a)} y1={sy + 20 * Math.sin(a)} x2={sx + 25 * Math.cos(a)} y2={sy + 25 * Math.sin(a)} stroke={theme.warning} strokeWidth={3} strokeLinecap="round" /> : null;
					})}
				</Svg>
				<View style={{ position: "absolute", left: 0, right: 0, top: cy - r * 0.62, alignItems: "center" }}>
					<Text style={[styles.huge, { color: theme.text }]}>{hours(p.fast ? p.fast.elapsedHours : planned)}</Text>
					<Text style={[styles.meta, { color: theme.textSecondary }]}>{p.fast ? (over ? "You made it" : `${hours(p.fast.remainingHours)} to go`) : "without food"}</Text>
				</View>
				<View style={[styles.ends, { left: cx - r - 43, right: width - cx - r - 43, top: cy + 14 }]}>
					<Text style={[styles.meta, { color: theme.textSecondary, width: 86, textAlign: "center" }]}>{p.fast ? time(from) : "Now"}</Text>
					<Text style={[styles.meta, { color: theme.textSecondary, width: 86, textAlign: "center" }]}>{time(to)}</Text>
				</View>
			</View>

			<View style={{ paddingHorizontal: 20, marginTop: 14 }}>
				{p.fast ? <Main label={over ? "Finish" : "End it now"} icon={over ? "checkmark" : "stop"} onPress={p.onEnd} quiet={!over} /> : <Main label={`Start ${planned} hours`} icon="play" onPress={p.onStart} />}
			</View>

			{!p.fast && (
				<>
					<Head text="How long" />
					{FASTING_PRESETS.map((f) => {
						const on = f.type === p.type;
						return (
							<Pressable key={f.type} onPress={() => p.setType(f.type)} style={styles.row} accessibilityRole="radio" accessibilityState={{ checked: on }}>
								<Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? theme.primary : theme.textMuted} />
								<View style={{ flex: 1 }}>
									<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{f.label}</Text>
									<Text style={[styles.meta, { fontSize: 14, color: theme.textSecondary }]}>{f.description}</Text>
								</View>
								{on && f.type === "custom" && (
									<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
										<Step icon="remove" label="One hour less" onPress={() => p.setCustom(Math.max(1, p.custom - 1))} />
										<Text style={{ minWidth: 40, textAlign: "center", fontSize: 17, fontWeight: "700", color: theme.text }}>{p.custom} h</Text>
										<Step icon="add" label="One hour more" onPress={() => p.setCustom(Math.min(72, p.custom + 1))} />
									</View>
								)}
							</Pressable>
						);
					})}
				</>
			)}

			{past.length > 0 && (
				<>
					<Head text="Behind you" />
					{past.map((f) => {
						const h = (new Date(f.endTime!).getTime() - new Date(f.startTime).getTime()) / 3600000;
						return (
							<View key={f.id} style={styles.bar}>
								<Text style={[styles.meta, { width: 62, color: theme.textSecondary }]}>{day(f.startTime)}</Text>
								<View style={{ flex: 1 }}>
									<View style={{ width: `${Math.max(4, (100 * h) / longest)}%`, height: 12, borderRadius: 6, backgroundColor: theme.warning }} />
								</View>
								<Text style={[styles.meta, { minWidth: 70, textAlign: "right", color: theme.text }]}>{hours(h)}</Text>
							</View>
						);
					})}
				</>
			)}
		</Page>
	);
}

function Step({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
	const theme = useColors();
	return (
		<Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceLight }}>
			<Ionicons name={icon as any} size={19} color={theme.text} />
		</Pressable>
	);
}

// ---- Gut: a branch with a leaf for every note --------------------------------

export function GutPage({ onLog }: { onLog: () => void }) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const logs = useNutritionStore((s) => s.gutHealthLogs);
	const latest = logs.slice(0, 14).reverse();
	const rate = (log: any): number => log.digestionRating || log.overallGutFeeling || 3;
	const color = (v: number) => (v >= 4 ? theme.success : v >= 3 ? theme.warning : theme.error);
	const word = (v: number) => (v >= 4 ? "Good" : v >= 3 ? "All right" : "Rough");
	const w = width - 40;
	const step = w / 14;
	const mean = latest.length ? latest.reduce((a, l) => a + rate(l), 0) / latest.length : 0;

	return (
		<Page>
			<View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
				<Text style={[styles.big, { color: theme.text }]}>{latest.length ? `${word(mean)} lately` : "How's your stomach?"}</Text>
				<Text style={[styles.meta, { color: theme.textSecondary }]}>{latest.length ? `From your last ${latest.length} ${latest.length === 1 ? "note" : "notes"}` : "Note it once a day and patterns show up here"}</Text>
				<Svg width={w} height={118} style={{ marginTop: 8 }}>
					<Path d={`M0 66C${w * 0.3} 48 ${w * 0.6} 82 ${w} 58`} stroke={mix(theme.success, theme.background, 0.45)} strokeWidth={5} strokeLinecap="round" fill="none" />
					{Array.from({ length: 14 }, (_, i) => {
						const log = latest[i - (14 - latest.length)];
						const x = step * (i + 0.5);
						const t = x / w;
						const y = 66 * (1 - t) ** 3 + 3 * 48 * t * (1 - t) ** 2 + 3 * 82 * t * t * (1 - t) + 58 * t ** 3;
						const len = log ? 20 + rate(log) * 6 : 15;
						return <Path key={i} d={petalPath(8.5, len)} fill={log ? color(rate(log)) : theme.surfaceLight} transform={`translate(${x} ${y}) rotate(${(i % 2 ? 158 : 22)}) translate(-8.5 ${-len})`} />;
					})}
				</Svg>
				<Main label="Note today" icon="add" onPress={onLog} />
			</View>

			{logs.length > 0 && <Head text="Your notes" />}
			{logs.slice(0, 6).map((log: any) => (
				<View key={log.id} style={styles.row}>
					<View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color(rate(log)) }} />
					<View style={{ flex: 1 }}>
						<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{word(rate(log))}</Text>
						<Text style={[styles.meta, { fontSize: 14, color: theme.textSecondary }]} numberOfLines={1}>
							{[`Stool type ${log.stoolType || log.stoolLog?.type || "not noted"}`, ...(log.symptoms ?? []).filter((x: string) => x !== "none")].join(", ")}
						</Text>
					</View>
					<Text style={[styles.meta, { color: theme.textSecondary }]}>{day(log.date)}</Text>
				</View>
			))}

			<Foods title="Brings good bacteria" foods={getProbioticFoods()} />
			<Foods title="Feeds them" foods={getPrebioticFoods()} />
		</Page>
	);
}

function Foods({ title, foods }: { title: string; foods: { id: string; name: string; gutHealthNotes?: string }[] }) {
	const theme = useColors();
	return (
		<>
			<Head text={title} />
			<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 22 }}>
				{foods.slice(0, 10).map((f) => (
					<View key={f.id} style={{ width: 148 }}>
						<Text style={{ fontSize: 16, lineHeight: 21, fontWeight: "600", color: theme.text }} numberOfLines={2}>
							{f.name}
						</Text>
						{!!f.gutHealthNotes && (
							<Text style={{ fontSize: 14, lineHeight: 19, color: theme.textSecondary }} numberOfLines={3}>
								{f.gutHealthNotes}
							</Text>
						)}
					</View>
				))}
			</ScrollView>
		</>
	);
}

// ---- Insights ---------------------------------------------------------------

export function FoodInsightsPage({ insights }: { insights: any[] }) {
	const theme = useColors();
	const store = useNutritionStore();
	const [coach, setCoach] = useState(false);
	const avg = store.getWeeklyAverages();
	const week = Array.from({ length: 7 }, (_, i) => {
		const d = new Date();
		d.setDate(d.getDate() - (6 - i));
		return { d, s: store.getDailySummary(d) };
	});
	const goal = week[6].s.calorieGoal || 2000;
	const top = Math.max(goal * 1.15, ...week.map((w) => w.s.totalCalories));
	const parts = [
		{ label: "Protein", g: avg.totalProtein, kcal: avg.totalProtein * 4, color: MACRO.protein },
		{ label: "Carbs", g: avg.totalCarbs, kcal: avg.totalCarbs * 4, color: MACRO.carbs },
		{ label: "Fat", g: avg.totalFat, kcal: avg.totalFat * 9, color: MACRO.fat },
	];
	const sum = parts.reduce((a, b) => a + b.kcal, 0);
	const H = 170;
	return (
		<Page>
			<View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
				<Text style={[styles.big, { color: theme.text }]}>{avg.totalCalories > 0 ? `${n(avg.totalCalories)} kcal a day` : "No meals noted this week"}</Text>
				<Text style={[styles.meta, { color: theme.textSecondary }]}>{avg.totalCalories > 0 ? "Average of the days you noted, last 7 days" : "Add what you eat and your week shows up here"}</Text>
			</View>

			<View style={{ height: H + 30, marginTop: 20, paddingHorizontal: 20 }}>
				<View style={{ position: "absolute", left: 20, right: 20, top: H * (1 - goal / top), flexDirection: "row", alignItems: "center", gap: 8 }}>
					<View style={{ flex: 1, height: 0, borderTopWidth: 2, borderStyle: "dashed", borderColor: theme.textMuted }} />
					<Text style={{ fontSize: 13, color: theme.textSecondary, fontVariant: ["tabular-nums"] }}>{n(goal)}</Text>
				</View>
				<View style={{ flexDirection: "row", alignItems: "flex-end", height: H, paddingRight: 46 }}>
					{week.map(({ d, s }, i) => (
						<View key={i} style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={`${d.toLocaleDateString([], { weekday: "long" })}: ${n(s.totalCalories)} calories`}>
							<View style={{ width: 22, height: Math.max(4, (H * s.totalCalories) / top), borderRadius: 11, backgroundColor: s.totalCalories === 0 ? theme.surfaceLight : i === 6 ? theme.primary : mix(theme.primary, theme.background, 0.4) }} />
							<Text style={{ position: "absolute", bottom: -25, fontSize: 13, fontWeight: i === 6 ? "800" : "500", color: i === 6 ? theme.text : theme.textSecondary }}>{d.toLocaleDateString([], { weekday: "narrow" })}</Text>
						</View>
					))}
				</View>
			</View>

			{sum > 0 && (
				<>
					<Head text="What it was made of" />
					<View style={{ flexDirection: "row", gap: 3, paddingHorizontal: 20, marginTop: 4 }}>
						{parts.map((x) => (
							<View key={x.label} style={{ flex: Math.max(0.04, x.kcal / sum) }}>
								<View style={{ height: 26, borderRadius: 7, backgroundColor: x.color, borderWidth: 1, borderColor: "#00000022" }} />
								<Text style={{ marginTop: 6, fontSize: 15, fontWeight: "700", color: theme.text }} numberOfLines={1}>
									{Math.round((100 * x.kcal) / sum)}%
								</Text>
								<Text style={{ fontSize: 13, color: theme.textSecondary }} numberOfLines={1}>
									{x.label}, {n(x.g)} g
								</Text>
							</View>
						))}
					</View>
				</>
			)}

			{insights.length > 0 && <Head text="Worth knowing" />}
			{insights.map((x: any, i) => (
				<View key={x.id ?? i} style={[styles.row, { alignItems: "flex-start", paddingVertical: 10 }]}>
					<Ionicons name={x.type === "warning" ? "alert-circle-outline" : x.type === "achievement" || x.type === "success" ? "checkmark-circle-outline" : "bulb-outline"} size={22} color={x.type === "warning" ? theme.warning : theme.primary} />
					<View style={{ flex: 1 }}>
						{!!x.title && <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: "600", color: theme.text }}>{x.title}</Text>}
						<Text style={{ fontSize: 15, lineHeight: 22, color: theme.textSecondary }}>{x.message ?? x.description}</Text>
					</View>
				</View>
			))}

			<Head text="Ask the coach" action={coach ? "Close" : undefined} onAction={() => setCoach(false)} />
			{coach ? (
				<PremiumFeatureGate feature="AI Insights" requiredPlan="pro">
					<NutritionAIInsights theme={theme} />
				</PremiumFeatureGate>
			) : (
				<View style={{ paddingHorizontal: 20 }}>
					<Text style={[styles.meta, { color: theme.textSecondary, marginBottom: 12 }]}>A closer look at your meals, water and what to change first.</Text>
					<Main label="Look at my week" icon="sparkles" onPress={() => setCoach(true)} quiet />
				</View>
			)}
		</Page>
	);
}

// ---- Water ------------------------------------------------------------------

export function WaterPage({
	goal,
	week,
	logs,
	reminder,
	onReminders,
	onGoal,
	onDelete,
}: {
	goal: number;
	week: { date: Date; totalMl: number }[];
	logs: { id: string; amount: number; timestamp: Date | string }[];
	reminder: string;
	onReminders: () => void;
	onGoal: () => void;
	onDelete: (id: string) => Promise<void>;
}) {
	const theme = useColors();
	const hit = week.filter((d) => d.totalMl >= goal).length;
	const clear = () =>
		Alert.alert("Empty the glass?", "This removes every drink noted today.", [
			{ text: "Keep", style: "cancel" },
			{
				text: "Empty it",
				style: "destructive",
				onPress: async () => {
					for (const log of logs) await onDelete(log.id);
				},
			},
		]);
	return (
		<Page>
			<View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
				<Text style={[styles.big, { color: theme.text }]}>{hit === 0 ? "Fill one glass a day" : `Full on ${hit} of 7 days`}</Text>
				<Text style={[styles.meta, { color: theme.textSecondary }]}>The last seven days</Text>
			</View>
			<View style={{ flexDirection: "row", paddingHorizontal: 14, marginTop: 18 }}>
				{week.map((d, i) => {
					const share = goal > 0 ? Math.min(1, d.totalMl / goal) : 0;
					return (
						<View key={i} style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={`${d.date.toLocaleDateString([], { weekday: "long" })}: ${n(d.totalMl)} millilitres`}>
							<View style={{ width: 34, height: 112, borderBottomLeftRadius: 11, borderBottomRightRadius: 11, borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: "hidden", justifyContent: "flex-end", backgroundColor: theme.surfaceLight }}>
								<View style={{ height: `${share * 100}%`, backgroundColor: theme.info, opacity: i === 6 ? 1 : 0.7 }} />
							</View>
							<Text style={{ marginTop: 7, fontSize: 13, fontWeight: i === 6 ? "800" : "500", color: i === 6 ? theme.text : theme.textSecondary }}>{d.date.toLocaleDateString([], { weekday: "narrow" })}</Text>
						</View>
					);
				})}
			</View>

			<View style={{ marginTop: 22 }}>
				{(
					[
						["notifications-outline", "Reminders", reminder, onReminders],
						["flag-outline", "Daily goal", `${n(goal)} ml`, onGoal],
					] as const
				).map(([icon, label, value, run]) => (
					<PressableScale key={label} onPress={run} pressedScale={0.98} style={styles.row} accessibilityRole="button">
						<Ionicons name={icon} size={23} color={theme.primary} />
						<View style={{ flex: 1 }}>
							<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{label}</Text>
							<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }}>{value}</Text>
						</View>
						<Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
					</PressableScale>
				))}
			</View>

			<Head text="Today" action={logs.length ? "Empty" : undefined} onAction={clear} />
			{logs.length === 0 && <Text style={[styles.meta, { paddingHorizontal: 20, color: theme.textSecondary }]}>Nothing yet. Your first glass goes here.</Text>}
			{logs.map((log) => (
				<View key={log.id} style={[styles.row, { minHeight: 48 }]}>
					<Ionicons name="water" size={18} color={theme.info} />
					<Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: theme.text }}>{log.amount} ml</Text>
					<Text style={[styles.meta, { color: theme.textSecondary }]}>{time(log.timestamp)}</Text>
					<Pressable onPress={() => onDelete(log.id)} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Remove ${log.amount} millilitres`}>
						<Ionicons name="close" size={18} color={theme.textMuted} />
					</Pressable>
				</View>
			))}
		</Page>
	);
}

const styles = StyleSheet.create({
	big: { fontFamily: BLOOM_DISPLAY, fontSize: 28, lineHeight: 34, letterSpacing: -0.7 },
	huge: { fontFamily: BLOOM_DISPLAY, fontSize: 42, lineHeight: 50, letterSpacing: -1.2, fontVariant: ["tabular-nums"] },
	meta: { fontSize: 15, lineHeight: 21, fontVariant: ["tabular-nums"] },
	ends: { position: "absolute", flexDirection: "row", justifyContent: "space-between" },
	main: { height: 54, borderRadius: 27, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
	row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingHorizontal: 20 },
	bar: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 40, paddingHorizontal: 20 },
});
