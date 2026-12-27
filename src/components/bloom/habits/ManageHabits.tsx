import { useColors } from "@/src/context/themeContext";
import type { HabitToday } from "@/src/services/game/xp";
import { Habit } from "@/src/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BloomHabitRow } from "../BloomHabitRow";
import { PageHeader, Sections } from "../world/World";

export type SortKey = "manual" | "name" | "color" | "score" | "status" | "created";
const SORTS: { key: SortKey; label: string }[] = [
	{ key: "manual", label: "My order" },
	{ key: "name", label: "Name" },
	{ key: "status", label: "Done" },
	{ key: "score", label: "Most done" },
	{ key: "created", label: "Newest" },
	{ key: "color", label: "Colour" },
];

interface Props {
	habits: Habit[];
	archived: Habit[];
	sortBy: SortKey;
	onSort: (key: SortKey) => void;
	today: Map<string, HabitToday>;
	progress: (habitId: string, date: Date) => { done: number; target: number };
	onToggle: (habitId: string, date: Date) => void;
	onOpen: (habit: Habit) => void;
	onHold: (habit: Habit) => void;
	onRestore: (habit: Habit) => void;
	onDelete: (habit: Habit) => void;
	onInsights: () => void;
	onBack: () => void;
	/** The month grid, one per habit. */
	month: (habit: Habit) => ReactNode;
}

/** Everything the scroll leaves out: the week and month side by side, order, archive, insights. */
export function ManageHabits(p: Props) {
	const theme = useColors();
	const [view, setView] = useState<"week" | "month" | "archive">("week");
	const now = new Date();
	const days = [0, 1, 2, 3, 4].map((i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
	const items = [
		{ key: "week" as const, label: "Week" },
		{ key: "month" as const, label: "Months" },
		...(p.archived.length ? [{ key: "archive" as const, label: `Archive (${p.archived.length})` }] : []),
	];
	return (
		<View style={{ flex: 1, backgroundColor: theme.background }}>
			<PageHeader
				title="All habits"
				onBack={p.onBack}
				right={
					<Pressable onPress={p.onInsights} style={styles.icon} accessibilityRole="button" accessibilityLabel="Insights">
						<Ionicons name="sparkles-outline" size={23} color={theme.text} />
					</Pressable>
				}
				nav={<Sections items={items} active={view} onChange={setView} color={theme.text} accent={theme.primary} />}
			/>
			<ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
				{view !== "archive" && (
					<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 18, paddingVertical: 10 }}>
						{SORTS.map((s) => (
							<Pressable key={s.key} onPress={() => p.onSort(s.key)} hitSlop={8} style={{ paddingVertical: 6 }} accessibilityRole="button" accessibilityState={{ selected: p.sortBy === s.key }}>
								<Text style={{ fontSize: 14, fontWeight: p.sortBy === s.key ? "700" : "500", color: p.sortBy === s.key ? theme.primary : theme.textSecondary }}>{s.label}</Text>
							</Pressable>
						))}
					</ScrollView>
				)}
				{view === "week" && (
					<View style={{ paddingHorizontal: 16 }}>
						<View style={styles.days}>
							{days.map((d) => (
								<Text key={d.toDateString()} style={{ width: 28, textAlign: "center", fontSize: 13, fontWeight: "600", color: theme.textSecondary }}>
									{d.getDate()}
								</Text>
							))}
						</View>
						{p.habits.map((habit) => (
							<BloomHabitRow
								key={habit.id}
								habit={habit}
								days={days}
								today={p.today.get(habit.id)}
								getProgressForDate={p.progress}
								onToggleDate={(d) => p.onToggle(habit.id, d)}
								onPress={() => p.onOpen(habit)}
								onLongPress={() => p.onHold(habit)}
								theme={theme}
							/>
						))}
					</View>
				)}
				{view === "month" && p.habits.map((h) => <React.Fragment key={h.id}>{p.month(h)}</React.Fragment>)}
				{view === "archive" &&
					p.archived.map((h) => (
						<View key={h.id} style={[styles.archived, { borderTopColor: theme.border }]}>
							<Ionicons name={(h.icon || "checkmark-circle-outline") as any} size={22} color={h.color} />
							<View style={{ flex: 1 }}>
								<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }} numberOfLines={1}>
									{h.name}
								</Text>
								{h.archivedAt && <Text style={{ fontSize: 14, color: theme.textSecondary }}>Since {new Date(h.archivedAt).toLocaleDateString()}</Text>}
							</View>
							<Pressable onPress={() => p.onRestore(h)} style={styles.icon} accessibilityRole="button" accessibilityLabel={`Restore ${h.name}`}>
								<Ionicons name="arrow-undo-outline" size={22} color={theme.primary} />
							</Pressable>
							<Pressable onPress={() => p.onDelete(h)} style={styles.icon} accessibilityRole="button" accessibilityLabel={`Delete ${h.name}`}>
								<Ionicons name="trash-outline" size={21} color={theme.error} />
							</Pressable>
						</View>
					))}
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
	days: { flexDirection: "row", gap: 8, justifyContent: "flex-end", paddingHorizontal: 4, paddingBottom: 8 },
	archived: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingHorizontal: 20, borderTopWidth: StyleSheet.hairlineWidth },
});
