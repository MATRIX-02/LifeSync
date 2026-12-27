import { useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { QUEST_BONUS } from "@/src/services/game/quests";
import { MAX_SHIELDS, SHIELD_EVERY, STAGES, XP, xpAtLevel } from "@/src/services/game/xp";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Sheet } from "./world/Sheet";

/** Every number here comes from the rules themselves, so it can't go out of date. */
const EARN: [string, string, string][] = [
	["Finish a habit", `${XP.habit}`, `Plus 1 for each day of its streak, up to ${XP.maxStreakBonus} more. Half done earns half.`],
	["A habit you do several times a day", `up to ${XP.habit + XP.maxExtraCompletions}`, `${XP.perExtraCompletion} extra for each time past the first.`],
	["Every habit in a day", `+${XP.fullBloom}`, "The full bloom. Needs at least two habits that day."],
	["Finish a workout", `${XP.workout} to ${XP.workout + XP.maxWorkoutMinutes}`, `${XP.workout}, plus 1 per minute. Counts ${XP.workoutsPerDay} times a day.`],
	["Note your money", `${XP.moneyDay}`, "Once a day, however many payments you add."],
	["Sit quietly", `up to ${XP.calmDay + XP.maxCalmMinutes}`, `${XP.calmDay} once a day, plus 1 per minute, up to ${XP.maxCalmMinutes} more.`],
	["Daily quests", "15 to 30", `Three a day, and ${QUEST_BONUS} more for collecting all three.`],
];

export function XpGuide({ visible, onClose }: { visible: boolean; onClose: () => void }) {
	const theme = useColors();
	const { xp, level, into, need, todayXp } = useGameProgress();
	return (
		<Sheet visible={visible} title="How XP works" onClose={onClose}>
			<Text style={[styles.p, { color: theme.text }]}>
				You have {xp.toLocaleString()} XP, which is level {level}. {need - into} more takes you to level {level + 1}.
				{todayXp > 0 ? ` Your habits earned ${todayXp} today.` : ""}
			</Text>
			{EARN.map(([what, amount, how]) => (
				<View key={what} style={[styles.row, { borderTopColor: theme.border }]}>
					<View style={{ flex: 1 }}>
						<Text style={[styles.what, { color: theme.text }]}>{what}</Text>
						<Text style={[styles.how, { color: theme.textSecondary }]}>{how}</Text>
					</View>
					<Text style={[styles.amount, { color: theme.primary }]}>{amount}</Text>
				</View>
			))}

			<Text style={[styles.h, { color: theme.text }]}>Levels</Text>
			<Text style={[styles.p, { color: theme.textSecondary }]}>
				Level 2 takes 100 XP, and each level after that takes 20 more than the last. Your character changes at{" "}
				{STAGES.slice(1)
					.map((s) => `level ${s.from} (${xpAtLevel(s.from).toLocaleString()} XP)`)
					.join(", ")}
				.
			</Text>
			<Text style={[styles.h, { color: theme.text }]}>Nothing is lost</Text>
			<Text style={[styles.p, { color: theme.textSecondary }]}>
				XP is counted from everything you have ever logged, so your past days are in there too. Undo a tick and its XP goes back. Delete a habit and you keep what it earned.
			</Text>
			<Text style={[styles.h, { color: theme.text }]}>Streak shields</Text>
			<Text style={[styles.p, { color: theme.textSecondary }]}>
				Every {SHIELD_EVERY} days in a row earns a shield. Miss a day and a shield is used instead of your streak. You can hold {MAX_SHIELDS}.
			</Text>
		</Sheet>
	);
}

const styles = StyleSheet.create({
	p: { fontSize: 15, lineHeight: 22, marginBottom: 6 },
	h: { fontSize: 17, fontWeight: "700", marginTop: 16, marginBottom: 4 },
	row: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
	what: { fontSize: 16, fontWeight: "600" },
	how: { fontSize: 14, lineHeight: 20, marginTop: 2 },
	amount: { fontSize: 17, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
