import { MUSCLE_GROUP_INFO } from "@/src/data/exerciseDatabase";
import type { MuscleGroup } from "@/src/types/workout";
import { useColors } from "@/src/context/themeContext";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { mix } from "@/src/utils/color";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Body3D } from "../body/Body3D";
import { heatColor } from "../body/BodyModel";
import { Sections } from "../world/World";
import { Head } from "./BloomTrain";

type Range = "week" | "month" | "year" | "all";

interface Props {
	sex: "male" | "female";
	range: Range;
	onRange: (r: Range) => void;
	heat: Record<MuscleGroup, number>;
	selected: MuscleGroup | null;
	onMuscle: (m: any) => void;
	workouts: number;
	minutes: number;
	streak: number;
	best: number;
	days: { day: string; count: number; duration: number }[];
	month: { daysInMonth: number; workoutDays: Set<number> };
	top: (m: MuscleGroup) => { name: string; sets: number; volume: string }[];
	records: { id: string; name: string; date: string; value: string; gain?: string }[];
}

/** Progress is read off the body first; the numbers come after. */
export function BloomProgress(p: Props) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const worked = (Object.entries(p.heat) as [MuscleGroup, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
	const shown = p.selected ? { [p.selected]: Math.max(p.heat[p.selected], 1) } : p.heat;
	const longest = Math.max(1, ...p.days.map((d) => d.duration));
	const hours = p.minutes >= 60 ? `${Math.floor(p.minutes / 60)} h ${Math.round(p.minutes % 60)} min` : `${Math.round(p.minutes)} min`;
	const list = p.selected ? p.top(p.selected) : [];

	return (
		<ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
			<View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
				<Text style={[styles.big, { color: theme.text }]}>
					{p.workouts} {p.workouts === 1 ? "workout" : "workouts"}
				</Text>
				<Text style={[styles.meta, { color: theme.textSecondary }]}>
					{hours} of training. {p.streak > 0 ? `${p.streak} ${p.streak === 1 ? "day" : "days"} in a row now, ` : ""}
					{p.streak > 0 ? "best" : "Best run"} {p.best} {p.best === 1 ? "day" : "days"}.
				</Text>
				<View style={{ marginTop: 6 }}>
					<Sections
						items={[
							{ key: "week", label: "Week" },
							{ key: "month", label: "Month" },
							{ key: "year", label: "Year" },
							{ key: "all", label: "All" },
						]}
						active={p.range}
						onChange={p.onRange}
						color={theme.text}
						accent={theme.primary}
					/>
				</View>
			</View>

			<View style={{ marginTop: 14 }}>
				<Body3D sex={p.sex} heat={shown} height={430} theme={theme} onPress={p.onMuscle} />
			</View>

			<Head text={p.selected ? MUSCLE_GROUP_INFO[p.selected]?.name ?? "Muscle" : "Most worked"} action={p.selected ? "Show all" : undefined} onAction={() => p.onMuscle(p.selected)} />
			{p.selected ? (
				list.length ? (
					list.map((e) => (
						<View key={e.name} style={styles.row}>
							<Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
								{e.name}
							</Text>
							<Text style={[styles.meta, { color: theme.textSecondary }]}>
								{e.sets} sets, {e.volume}
							</Text>
						</View>
					))
				) : (
					<Text style={[styles.meta, styles.pad, { color: theme.textSecondary }]}>No finished sets for this one yet.</Text>
				)
			) : worked.length ? (
				worked.slice(0, 6).map(([m, v]) => (
					<Pressable key={m} onPress={() => p.onMuscle(m)} style={styles.row} accessibilityRole="button" accessibilityLabel={`${MUSCLE_GROUP_INFO[m]?.name}, ${v} percent of your most worked muscle`}>
						<Text style={[styles.name, { color: theme.text, flex: 0, width: 112 }]} numberOfLines={1}>
							{MUSCLE_GROUP_INFO[m]?.name}
						</Text>
						<Bar width={width - 40 - 112 - 14} value={v / 100} color={heatColor(theme, v)} track={theme.surfaceLight} />
					</Pressable>
				))
			) : (
				<Text style={[styles.meta, styles.pad, { color: theme.textSecondary }]}>Finish a workout and the muscles you used light up here. Tap one to see what trained it.</Text>
			)}

			<Head text="Last 7 days" />
			<View style={styles.week}>
				{p.days.map((d) => (
					<View key={d.day} style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={`${d.day}, ${d.count} workouts, ${Math.round(d.duration)} minutes`}>
						<Text style={[styles.small, { color: theme.text }]}>{d.count ? Math.round(d.duration) : ""}</Text>
						<Post height={d.count ? 24 + 66 * (d.duration / longest) : 10} color={d.count ? theme.primary : theme.surfaceLight} />
						<Text style={[styles.small, { color: theme.textSecondary, marginTop: 6 }]}>{d.day.slice(0, 2)}</Text>
					</View>
				))}
			</View>
			<Text style={[styles.meta, styles.pad, { color: theme.textSecondary }]}>
				Minutes a day. {p.month.workoutDays.size} of {p.month.daysInMonth} days trained this month.
			</Text>

			<Head text="Personal bests" />
			{p.records.length ? (
				p.records.map((r) => (
					<View key={r.id} style={styles.row}>
						<View style={{ flex: 1 }}>
							<Text style={[styles.name, { color: theme.text, flex: 0 }]} numberOfLines={1}>
								{r.name}
							</Text>
							<Text style={[styles.meta, { color: theme.textSecondary }]}>{r.date}</Text>
						</View>
						<View style={{ alignItems: "flex-end" }}>
							<Text style={[styles.value, { color: theme.text }]}>{r.value}</Text>
							{!!r.gain && <Text style={[styles.meta, { color: mix(theme.success, theme.text, 0.25) }]}>+{r.gain}</Text>}
						</View>
					</View>
				))
			) : (
				<Text style={[styles.meta, styles.pad, { color: theme.textSecondary }]}>Your heaviest, longest and fastest will be kept here.</Text>
			)}
		</ScrollView>
	);
}

/** Slanted like everything else in the hall. Drawn, because Android has no skew. */
function Bar({ width, value, color, track }: { width: number; value: number; color: string; track: string }) {
	const d = (w: number) => `M7 1H${w}L${w - 6} 15H1Z`;
	return (
		<Svg width={width} height={16}>
			<Path d={d(width - 1)} fill={track} />
			<Path d={d(Math.max(20, (width - 1) * value))} fill={color} />
		</Svg>
	);
}

function Post({ height, color }: { height: number; color: string }) {
	return (
		<Svg width={30} height={height}>
			<Path d={`M9 0H30L21 ${height}H0Z`} fill={color} />
		</Svg>
	);
}

const styles = StyleSheet.create({
	big: { fontFamily: BLOOM_DISPLAY, fontSize: 30, lineHeight: 37, letterSpacing: -0.9 },
	meta: { fontSize: 14, lineHeight: 20, fontVariant: ["tabular-nums"] },
	pad: { paddingHorizontal: 20 },
	row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 46, paddingHorizontal: 20, paddingVertical: 4 },
	name: { flex: 1, fontSize: 16, fontWeight: "600" },
	value: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
	week: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 14, marginBottom: 8 },
	small: { fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
