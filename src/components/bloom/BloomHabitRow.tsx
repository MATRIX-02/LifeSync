import { PressableScale } from "@/src/components/PressableScale";
import { Theme } from "@/src/context/themeContext";
import type { HabitToday } from "@/src/services/game/xp";
import { Habit } from "@/src/types";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LeafBurst } from "./LeafBurst";

const LEAF = 27;

interface LeafCellProps {
	color: string;
	done: number;
	target: number;
	isToday: boolean;
	label: string;
	theme: Theme;
	onPress: () => void;
}

/** One day of one habit: a leaf that fills up. */
function LeafCell({ color, done, target, isToday, label, theme, onPress }: LeafCellProps) {
	const [burst, setBurst] = useState(0);
	const goal = Math.max(1, target);
	const complete = done >= goal;
	const off = target === 0 && done === 0;
	const partial = !complete && done > 0;

	// Celebrate once the tick is saved, not when it's tapped: a write that
	// fails shouldn't look like a win. Refreshes and other screens stay quiet.
	const tappedAt = useRef(0);
	const wasComplete = useRef(complete);
	useEffect(() => {
		if (complete && !wasComplete.current && Date.now() - tappedAt.current < 5000) setBurst((n) => n + 1);
		wasComplete.current = complete;
	}, [complete]);

	return (
		<PressableScale
			hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
			style={{ width: 28, height: 40, alignItems: "center", justifyContent: "center" }}
			accessibilityRole="button"
			accessibilityState={{ checked: complete }}
			accessibilityLabel={label}
			onPress={() => {
				tappedAt.current = Date.now();
				onPress();
			}}
		>
			{off ? (
				<Text style={{ fontSize: 14, color: theme.textMuted }}>–</Text>
			) : (
				<View
					style={{
						width: LEAF,
						height: LEAF,
						borderTopLeftRadius: 15,
						borderBottomRightRadius: 15,
						borderTopRightRadius: 3,
						borderBottomLeftRadius: 3,
						alignItems: "center",
						justifyContent: "center",
						backgroundColor: complete ? color : partial ? color + "30" : "transparent",
						borderWidth: complete ? 0 : isToday || partial ? 2 : 1.5,
						borderColor: isToday || partial ? color : theme.border,
					}}
				>
					{complete ? (
						<Ionicons name="checkmark" size={16} color={readableOn(color) === "#FFFFFF" ? "#FFFFFF" : mix(color, "#000000", 0.72)} />
					) : goal > 1 ? (
						<Text
							numberOfLines={1}
							adjustsFontSizeToFit
							minimumFontScale={0.5}
							style={{
								width: LEAF - 5,
								textAlign: "center",
								fontSize: 10,
								fontWeight: "700",
								color: done > 0 ? theme.text : theme.textMuted,
							}}
						>
							{done}/{goal}
						</Text>
					) : null}
				</View>
			)}
			{burst > 0 && <LeafBurst key={burst} color={color} />}
		</PressableScale>
	);
}

interface Props {
	habit: Habit;
	days: Date[];
	today?: HabitToday;
	getProgressForDate: (habitId: string, date: Date) => { done: number; target: number };
	onToggleDate: (date: Date) => void;
	onPress: () => void;
	onLongPress: () => void;
	theme: Theme;
}

export function BloomHabitRow({
	habit,
	days,
	today,
	getProgressForDate,
	onToggleDate,
	onPress,
	onLongPress,
	theme,
}: Props) {
	const now = new Date().toDateString();
	const streak = today?.streak ?? 0;
	const facts = [
		streak > 0 ? `${streak} day${streak === 1 ? "" : "s"}` : null,
		today && today.target > 0 ? `+${today.reward} XP` : "Not due today",
	].filter(Boolean);

	return (
		<View style={[styles.row, { borderTopColor: theme.border }]}>
			<TouchableOpacity
				style={styles.main}
				onPress={onPress}
				onLongPress={onLongPress}
				accessibilityRole="button"
				accessibilityHint="Opens statistics. Hold to archive or delete."
			>
				<View style={[styles.icon, { backgroundColor: habit.color + "26" }]}>
					<Ionicons
						name={(habit.icon || "checkmark-circle-outline") as any}
						size={19}
						color={mix(habit.color, theme.text, 0.2)}
					/>
				</View>
				<View style={{ flex: 1 }}>
					<Text style={[styles.name, { color: mix(habit.color, theme.text, 0.55) }]} numberOfLines={1}>
						{habit.name}
					</Text>
					<Text style={[styles.facts, { color: theme.textSecondary }]} numberOfLines={1}>
						{facts.join(", ")}
					</Text>
				</View>
			</TouchableOpacity>
			<View style={styles.days}>
				{days.map((date) => {
					const { done, target } = getProgressForDate(habit.id, date);
					return (
						<LeafCell
							key={date.toDateString()}
							color={habit.color}
							done={done}
							target={target}
							isToday={date.toDateString() === now}
							label={`${habit.name}, ${date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}, ${done} of ${Math.max(1, target)}`}
							theme={theme}
							onPress={() => onToggleDate(date)}
						/>
					);
				})}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 60,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
	main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, marginRight: 8 },
	icon: { width: 36, height: 36, borderRadius: 13, alignItems: "center", justifyContent: "center" },
	name: { fontSize: 15, fontWeight: "600" },
	facts: { fontSize: 12, marginTop: 1, fontVariant: ["tabular-nums"] },
	days: { flexDirection: "row", gap: 8, paddingHorizontal: 4 },
});
