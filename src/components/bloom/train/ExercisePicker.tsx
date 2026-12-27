import { useTheme } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { EXERCISE_DATABASE, matchesExercise, MUSCLE_GROUP_INFO } from "@/src/data/exerciseDatabase";
import type { Exercise, ExerciseCategory, MuscleGroup } from "@/src/types/workout";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { Sheet } from "../world/Sheet";
import { ExerciseRow } from "./ExerciseRow";
import { Pick } from "./KitSheets";
import { Slanted } from "./slant";

const MUSCLES = Object.entries(MUSCLE_GROUP_INFO) as [MuscleGroup, { name: string }][];

/** Kinds that aren't about one muscle. They follow the muscles in the same row. */
const KINDS: [ExerciseCategory, string][] = [
	["cardio", "Cardio"],
	["flexibility", "Stretching"],
	["hiit", "HIIT"],
	["calisthenics", "Calisthenics"],
	["plyometrics", "Jumps"],
];

interface Props {
	visible: boolean;
	title?: string;
	onClose: () => void;
	onPick: (exercise: Exercise) => void;
	/** Left out when a tap already opens the details. */
	onInfo?: (exercise: Exercise) => void;
	onCreate: (name: string, muscles: MuscleGroup[]) => void;
}

/** Every exercise, the user's own included. */
export function ExercisePicker({ visible, title = "Add an exercise", onClose, onPick, onInfo, onCreate }: Props) {
	const { theme, isDark } = useTheme();
	const [query, setQuery] = useState("");
	const [filter, setFilter] = useState<MuscleGroup | ExerciseCategory | "all">("all");
	const own = useWorkoutStore((s) => s.customExercises);
	const [making, setMaking] = useState(false);
	const list = useMemo(() => {
		const mine = (own ?? []).map((e) => ({ ...e, targetMuscles: e.targetMuscles ?? e.primaryMuscles }) as unknown as Exercise);
		const kind = KINDS.some(([k]) => k === filter);
		return [...mine, ...EXERCISE_DATABASE].filter(
			(e) =>
				(filter === "all" || (kind ? e.category === filter : e.primaryMuscles.includes(filter as MuscleGroup) || e.secondaryMuscles?.includes(filter as MuscleGroup))) &&
				(!query.trim() || matchesExercise(e, query.trim())),
		);
	}, [filter, query, own]);
	const top = initialWindowMetrics?.insets.top ?? 0;

	return (
		<Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
			<View style={{ flex: 1, paddingTop: top + 6, backgroundColor: theme.background }}>
				<StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
				<View style={styles.head}>
					<Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
						<Ionicons name="close" size={26} color={theme.text} />
					</Pressable>
					<Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
						{title}
					</Text>
					<Pressable onPress={() => setMaking(true)} style={styles.own} accessibilityRole="button" accessibilityLabel="Make your own exercise">
						<Text style={{ fontSize: 16, fontWeight: "600", color: theme.primary }}>Your own</Text>
					</Pressable>
				</View>
				<View style={[styles.search, { backgroundColor: theme.surfaceLight }]}>
					<Ionicons name="search" size={20} color={theme.textSecondary} />
					<TextInput
						value={query}
						onChangeText={setQuery}
						placeholder="Search"
						placeholderTextColor={theme.textSecondary}
						style={{ flex: 1, fontFamily: "BloomSans-Regular", fontSize: 16, color: theme.text, paddingVertical: 0 }}
						returnKeyType="search"
						accessibilityLabel="Search exercises"
					/>
					{!!query && (
						<Pressable onPress={() => setQuery("")} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear">
							<Ionicons name="close-circle" size={20} color={theme.textSecondary} />
						</Pressable>
					)}
				</View>
				<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 20 }} keyboardShouldPersistTaps="handled">
					<Pick text="All" on={filter === "all"} onPress={() => setFilter("all")} />
					{MUSCLES.map(([key, info]) => (
						<Pick key={key} text={info.name} on={filter === key} onPress={() => setFilter(key)} />
					))}
					{KINDS.map(([key, name]) => (
						<Pick key={key} text={name} on={filter === key} onPress={() => setFilter(key)} />
					))}
				</ScrollView>
				<FlatList
					data={list}
					keyExtractor={(e) => e.id}
					keyboardShouldPersistTaps="handled"
					initialNumToRender={10}
					contentContainerStyle={{ paddingBottom: 32 + (initialWindowMetrics?.insets.bottom ?? 0) }}
					renderItem={({ item }) => (
						<View style={{ flexDirection: "row", alignItems: "center" }}>
							<View style={{ flex: 1 }}>
								<ExerciseRow item={item} onPress={onPick} />
							</View>
							{onInfo && (
								<Pressable onPress={() => onInfo(item)} style={styles.info} accessibilityRole="button" accessibilityLabel={`How to do ${item.name}`}>
									<Ionicons name="information-circle-outline" size={24} color={theme.textSecondary} />
								</Pressable>
							)}
						</View>
					)}
					ListEmptyComponent={
						<View style={{ paddingHorizontal: 20, paddingTop: 24 }}>
							<Text style={{ fontSize: 20, fontWeight: "700", color: theme.text }}>Not in here yet</Text>
							<Text style={{ fontSize: 16, lineHeight: 23, marginTop: 4, color: theme.textSecondary }}>Try another word, or add it as your own.</Text>
							<Pressable onPress={() => setMaking(true)} style={{ minHeight: 48, justifyContent: "center" }} accessibilityRole="button">
								<Text style={{ fontSize: 16, fontWeight: "600", color: theme.primary }}>Make your own</Text>
							</Pressable>
						</View>
					}
				/>
				<MakeOwn visible={making} start={query} onClose={() => setMaking(false)} onCreate={(name, muscles) => (setMaking(false), setQuery(""), onCreate(name, muscles))} />
			</View>
		</Modal>
	);
}

function MakeOwn({ visible, start, onClose, onCreate }: { visible: boolean; start: string; onClose: () => void; onCreate: Props["onCreate"] }) {
	const { theme } = useTheme();
	const [name, setName] = useState<string | null>(null);
	const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
	const [asked, setAsked] = useState(false);
	const text = name ?? start;
	const missing = !text.trim() ? "Give it a name first." : !muscles.length ? "Pick at least one muscle." : null;
	return (
		<Sheet visible={visible} title="Your own exercise" onClose={onClose}>
			<TextInput
				value={text}
				onChangeText={setName}
				placeholder="What's it called?"
				placeholderTextColor={theme.textMuted}
				style={{ fontFamily: "BloomSans-SemiBold", fontSize: 20, color: theme.text, paddingHorizontal: 0, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}
				accessibilityLabel="Exercise name"
			/>
			<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text, marginTop: 22 }}>What does it work?</Text>
			<View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 20 }}>
				{MUSCLES.map(([key, info]) => (
					<Pick key={key} text={info.name} on={muscles.includes(key)} onPress={() => setMuscles((m) => (m.includes(key) ? m.filter((x) => x !== key) : [...m, key]))} />
				))}
			</View>
			<Text style={{ minHeight: 22, marginTop: 10, marginBottom: 6, fontSize: 15, color: theme.error }} accessibilityLiveRegion="polite">
				{asked ? missing : ""}
			</Text>
			<Slanted
				label="Add it"
				icon="add"
				onPress={() => {
					if (missing) return setAsked(true);
					onCreate(text.trim(), muscles);
					setName(null);
					setMuscles([]);
					setAsked(false);
				}}
			/>
		</Sheet>
	);
}

const styles = StyleSheet.create({
	head: { flexDirection: "row", alignItems: "center", paddingLeft: 8, paddingRight: 20 },
	close: { width: 44, height: 48, alignItems: "center", justifyContent: "center" },
	title: { flex: 1, fontFamily: BLOOM_DISPLAY, fontSize: 23, lineHeight: 30, letterSpacing: -0.6 },
	own: { minHeight: 48, justifyContent: "center" },
	search: { flexDirection: "row", alignItems: "center", gap: 10, height: 48, borderRadius: 14, marginHorizontal: 20, marginTop: 8, marginBottom: 4, paddingHorizontal: 14 },
	info: { width: 54, height: 84, alignItems: "center", justifyContent: "center" },
});
