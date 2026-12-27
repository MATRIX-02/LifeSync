import { PressableScale } from "@/src/components/PressableScale";
import { useBloomUi } from "@/src/context/bloomUiStore";
import { useCalmStore, useSittings } from "@/src/context/calmStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { useColors } from "@/src/context/themeContext";
import { LENGTHS, Practice, PRACTICES, SOUNDS } from "@/src/data/calm";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { dayNumber } from "@/src/services/game/xp";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Doors } from "../open";
import { Head } from "../train/BloomTrain";
import { Sheet } from "../world/Sheet";
import { World } from "../world/World";
import { FloatingLotus, Ripples } from "./Ripples";
import { Sitting } from "./Sitting";

const SCENE_H = 440;
const FITS = /medit|breath|mindful|calm|dhyan/i;

/** Calm is the pond at night. Everything here is a ring on the water. */
export function CalmScreen() {
	const theme = useColors();
	const router = useRouter();
	const { userId } = useGameProgress();
	const sittings = useSittings(userId);
	const lengths = useCalmStore((s) => s.lengths);
	const inBar = useModuleStore((s) => s.enabledModules.length % 2 === 0);
	const habitsOn = useModuleStore((s) => s.enabledModules.includes("habits"));
	const hasHabit = useHabitStore((s) => s.habits.some((h) => !h.isArchived && FITS.test(h.name)));
	const [chosen, setChosen] = useState<Practice | null>(null);
	const [running, setRunning] = useState<{ practice: Practice; minutes: number } | null>(null);
	// The screen stays mounted behind the others, so a sitting left for another
	// place (a widget, a notification) has to be closed or its sound plays on.
	useFocusEffect(useCallback(() => () => setRunning(null), []));

	const now = new Date();
	const today = dayNumber(now);
	const minutesOn = new Map<number, number>();
	for (const s of sittings) minutesOn.set(dayNumber(s.date), (minutesOn.get(dayNumber(s.date)) ?? 0) + s.minutes);
	const doneToday = minutesOn.get(today) ?? 0;
	const week = Array.from({ length: 7 }, (_, i) => {
		const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
		return { date, minutes: minutesOn.get(dayNumber(date)) ?? 0 };
	});
	const weekTotal = week.reduce((n, d) => n + d.minutes, 0);

	const hour = now.getHours();
	const pick = PRACTICES.find((p) => p.id === (hour >= 21 || hour < 4 ? "night" : hour < 11 ? "even" : hour < 17 ? "box" : "timer"))!;
	const pickMinutes = lengths[pick.id] ?? pick.minutes;

	return (
		<>
			<World
				scene="grove"
				edge="ripple"
				height={SCENE_H}
				title={doneToday ? `${doneToday} quiet ${doneToday === 1 ? "minute" : "minutes"} today` : "The water is still"}
				subtitle={doneToday ? "Stay as long as you like" : "Sit by it for a few minutes"}
				onBack={inBar ? undefined : () => (router.canGoBack() ? router.back() : router.navigate("/(tabs)" as any))}
				stage={() => (
					<View style={styles.stage}>
						<PressableScale
							onPress={() => setRunning({ practice: pick, minutes: pickMinutes })}
							pressedScale={0.95}
							style={{ alignItems: "center" }}
							accessibilityRole="button"
							accessibilityLabel={`Begin ${pick.name}, ${pickMinutes} minutes`}
						>
							<View style={styles.water}>
								<Ripples size={330} color="#FFE9B8" flat />
							</View>
							<FloatingLotus size={150} />
							<View style={styles.begin}>
								<Ionicons name="play" size={17} color="#10152B" />
								<Text style={{ fontSize: 16, fontWeight: "700", color: "#10152B" }}>
									{pick.name}, {pickMinutes} min
								</Text>
							</View>
						</PressableScale>
					</View>
				)}
			>
				<View style={styles.week}>
					{week.map((d, i) => (
						<View key={i} style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={`${d.date.toLocaleDateString([], { weekday: "long" })}: ${d.minutes} minutes`}>
							<Rings minutes={d.minutes} color={theme.info} faint={theme.surfaceLight} />
							<Text style={{ fontSize: 13, fontWeight: i === 6 ? "800" : "500", color: i === 6 ? theme.text : theme.textSecondary }}>{d.date.toLocaleDateString([], { weekday: "narrow" })}</Text>
						</View>
					))}
				</View>
				<Text style={[styles.weekText, { color: theme.textSecondary }]}>
					{weekTotal ? `${weekTotal} ${weekTotal === 1 ? "minute" : "minutes"} in the last seven days` : "Each day you sit leaves a ring here"}
				</Text>

				{(["Breathe", "Sit"] as const).map((group) => (
					<View key={group}>
						<Head text={group} />
						{PRACTICES.filter((p) => p.group === group).map((p) => (
							<PressableScale key={p.id} onPress={() => setChosen(p)} pressedScale={0.98} style={styles.row} accessibilityRole="button">
								<View style={styles.pebble}>
									<Svg width={52} height={52} style={StyleSheet.absoluteFill}>
										<Circle cx={26} cy={26} r={24.5} fill="none" stroke={theme.primary} strokeOpacity={0.22} strokeWidth={2} />
										<Circle cx={26} cy={26} r={19} fill={mix(theme.primary, theme.background, 0.84)} />
									</Svg>
									<Ionicons name={p.icon as any} size={20} color={theme.primary} />
								</View>
								<View style={{ flex: 1 }}>
									<Text style={{ fontSize: 17, fontWeight: "600", color: theme.text }}>{p.name}</Text>
									<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }}>{p.line}</Text>
								</View>
								<Text style={{ fontSize: 14, color: theme.textSecondary, fontVariant: ["tabular-nums"] }}>{lengths[p.id] ?? p.minutes} min</Text>
							</PressableScale>
						))}
					</View>
				))}

				{habitsOn && !hasHabit && (
					<Doors
						items={[
							{
								label: "Make it a habit",
								icon: "leaf-outline",
								hint: "Its own place in your day, and a reminder",
								onPress: () => {
									useBloomUi.getState().setIntent("habit");
									router.navigate("/(tabs)" as any);
								},
							},
						]}
					/>
				)}
			</World>
			<Setup
				practice={chosen}
				onClose={() => setChosen(null)}
				onStart={(practice, minutes) => {
					setChosen(null);
					setRunning({ practice, minutes });
				}}
			/>
			{running && <Sitting {...running} onClose={() => setRunning(null)} />}
		</>
	);
}

/** A ring for the first minute, then one more at 5, 10 and 20. */
function Rings({ minutes, color, faint }: { minutes: number; color: string; faint: string }) {
	const count = minutes >= 20 ? 4 : minutes >= 10 ? 3 : minutes >= 5 ? 2 : minutes > 0 ? 1 : 0;
	return (
		<Svg width={46} height={46}>
			{[21, 16, 11, 6].map((r, i) => (
				<Circle key={r} cx={23} cy={23} r={r} fill={i === 3 && count > 0 ? color : "none"} stroke={3 - i < count ? color : faint} strokeOpacity={3 - i < count ? 1 - (3 - i) * 0.2 : 1} strokeWidth={2.5} />
			))}
		</Svg>
	);
}

function Setup({ practice, onClose, onStart }: { practice: Practice | null; onClose: () => void; onStart: (p: Practice, minutes: number) => void }) {
	const theme = useColors();
	const { lengths, sound, setSound, setLength } = useCalmStore();
	if (!practice) return null;
	const minutes = lengths[practice.id] ?? practice.minutes;
	const ink = readableOn(theme.primary);
	return (
		<Sheet visible title={practice.name} onClose={onClose}>
			<Text style={{ fontSize: 16, lineHeight: 24, color: theme.textSecondary }}>{practice.about}</Text>

			<Text style={[styles.h, { color: theme.text }]}>Minutes</Text>
			<View style={styles.lengths} accessibilityRole="radiogroup">
				{LENGTHS.map((m, i) => {
					const on = m === minutes;
					const size = 46 + i * 6;
					return (
						<Pressable
							key={m}
							onPress={() => setLength(practice.id, m)}
							accessibilityRole="radio"
							accessibilityState={{ checked: on }}
							accessibilityLabel={`${m} minutes`}
							style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: on ? theme.primary : "transparent", borderWidth: 2, borderColor: on ? theme.primary : theme.border }}
						>
							<Text style={{ fontSize: 18, fontWeight: "700", color: on ? ink : theme.text, fontVariant: ["tabular-nums"] }}>{m}</Text>
						</Pressable>
					);
				})}
			</View>

			<Text style={[styles.h, { color: theme.text }]}>Sound</Text>
			<View style={{ flexDirection: "row", justifyContent: "space-between" }} accessibilityRole="radiogroup">
				{SOUNDS.map((s) => {
					const on = s.id === sound;
					return (
						<Pressable key={s.id} onPress={() => setSound(s.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ alignItems: "center", gap: 5, minWidth: 60, minHeight: 56, justifyContent: "center" }}>
							<Ionicons name={s.icon} size={25} color={on ? theme.primary : theme.textMuted} />
							<Text style={{ fontSize: 13, fontWeight: on ? "700" : "500", color: on ? theme.text : theme.textSecondary }}>{s.label}</Text>
						</Pressable>
					);
				})}
			</View>

			<PressableScale onPress={() => onStart(practice, minutes)} pressedScale={0.97} style={[styles.start, { backgroundColor: theme.primary }]} accessibilityRole="button">
				<Ionicons name="play" size={19} color={ink} />
				<Text style={{ fontSize: 17, fontWeight: "700", color: ink }}>Begin</Text>
			</PressableScale>
		</Sheet>
	);
}

const styles = StyleSheet.create({
	stage: { position: "absolute", left: 0, right: 0, bottom: 62, alignItems: "center" },
	water: { position: "absolute", top: -72, alignItems: "center" },
	begin: { flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingLeft: 16, paddingRight: 20, borderRadius: 22, marginTop: 10, backgroundColor: "#FFFFFF" },
	week: { flexDirection: "row", paddingHorizontal: 14, marginTop: 6 },
	weekText: { fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 8, fontVariant: ["tabular-nums"] },
	row: { flexDirection: "row", alignItems: "center", gap: 15, minHeight: 68, paddingHorizontal: 20 },
	pebble: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
	h: { fontSize: 17, fontWeight: "700", marginTop: 22, marginBottom: 10 },
	lengths: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
	start: { height: 56, borderRadius: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, marginTop: 26 },
});
