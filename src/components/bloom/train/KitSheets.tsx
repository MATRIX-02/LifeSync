import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useColors } from "@/src/context/themeContext";
import type { BodyWeight } from "@/src/context/workoutStoreDB/types";
import { formatDuration } from "@/src/data/exerciseTracking";
import React from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Sheet } from "../world/Sheet";
import { Slanted } from "./slant";

const RESTS = [30, 60, 90, 120, 180];

/** A rest timer without a workout. */
export function RestSheet({ visible, time, left, onTime, onStart, onStop, onClose }: { visible: boolean; time: number; left: number | null; onTime: (s: number) => void; onStart: () => void; onStop: () => void; onClose: () => void }) {
	const theme = useColors();
	const running = left !== null;
	return (
		<Sheet visible={visible} title="Rest timer" onClose={onClose}>
			<Text style={[styles.time, { color: theme.text }]}>{formatDuration(left ?? time)}</Text>
			<View style={[styles.words, { opacity: running ? 0 : 1 }]} pointerEvents={running ? "none" : "auto"}>
				{RESTS.map((s) => (
					<Pick key={s} text={formatDuration(s)} on={s === time} onPress={() => onTime(s)} />
				))}
			</View>
			<Slanted label={running ? "Stop" : "Start"} icon={running ? "stop" : "play"} color={running ? theme.error : undefined} onPress={running ? onStop : onStart} />
		</Sheet>
	);
}

/** Today's body weight, and the last few under it. */
export function WeightSheet({ visible, value, unit, recent, onValue, onUnit, onSave, onClose }: { visible: boolean; value: string; unit: "kg" | "lbs"; recent: BodyWeight[]; onValue: (v: string) => void; onUnit: (u: "kg" | "lbs") => void; onSave: () => void; onClose: () => void }) {
	const theme = useColors();
	const ok = parseFloat(value) > 0;
	return (
		<Sheet visible={visible} title="Your weight" onClose={onClose}>
			<View style={styles.weight}>
				<TextInput
					value={value}
					onChangeText={onValue}
					keyboardType="decimal-pad"
					placeholder={recent[0] ? String(recent[0].weight) : "0"}
					placeholderTextColor={theme.textMuted}
					style={[styles.number, { color: theme.text }]}
					accessibilityLabel={`Weight in ${unit}`}
				/>
				{(["kg", "lbs"] as const).map((u) => (
					<Pick key={u} text={u} on={u === unit} onPress={() => onUnit(u)} />
				))}
			</View>
			<View style={{ opacity: ok ? 1 : 0.45 }} pointerEvents={ok ? "auto" : "none"}>
				<Slanted label="Log it" icon="checkmark-sharp" onPress={onSave} />
			</View>
			{recent.length > 0 && <Text style={[styles.head, { color: theme.text }]}>Before</Text>}
			{recent.map((entry) => (
				<View key={entry.id} style={styles.row}>
					<Text style={{ flex: 1, fontSize: 16, color: theme.textSecondary }}>{new Date(entry.date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</Text>
					<Text style={{ fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"], color: theme.text }}>
						{entry.weight} {entry.unit}
					</Text>
				</View>
			))}
		</Sheet>
	);
}

/** A choice in plain words, underlined when it's the one. */
export function Pick({ text, on, onPress }: { text: string; on: boolean; onPress: () => void }) {
	const theme = useColors();
	return (
		<Pressable onPress={onPress} style={{ minHeight: 46, justifyContent: "center" }} accessibilityRole="button" accessibilityState={{ selected: on }}>
			<Text style={{ fontSize: 16, fontWeight: on ? "700" : "500", color: on ? theme.text : theme.textSecondary }}>{text}</Text>
			<View style={{ height: 3, borderRadius: 2, marginTop: 3, backgroundColor: on ? theme.primary : "transparent" }} />
		</Pressable>
	);
}

const styles = StyleSheet.create({
	time: { fontFamily: BLOOM_DISPLAY, fontSize: 68, lineHeight: 84, letterSpacing: -2, textAlign: "center", fontVariant: ["tabular-nums"], marginTop: 10 },
	words: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 10, marginTop: 6, marginBottom: 18 },
	weight: { flexDirection: "row", alignItems: "center", gap: 18, marginTop: 6, marginBottom: 18 },
	number: { flex: 1, fontFamily: BLOOM_DISPLAY, fontSize: 52, height: 78, padding: 0, letterSpacing: -1.5 },
	head: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3, marginTop: 28, marginBottom: 4 },
	row: { flexDirection: "row", alignItems: "center", minHeight: 44 },
});
