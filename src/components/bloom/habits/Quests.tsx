import { PressableScale } from "@/src/components/PressableScale";
import { Theme } from "@/src/context/themeContext";
import { useQuests } from "@/src/hooks/useQuests";
import { QUEST_BONUS } from "@/src/services/game/quests";
import { readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, ReduceMotion, ZoomIn } from "react-native-reanimated";
import { LeafBurst } from "../LeafBurst";

export function Quests({ theme }: { theme: Theme }) {
	const { quests, collect } = useQuests();
	if (quests.length === 0) return null;
	const left = quests.filter((q) => !q.collected).length;
	return (
		<View style={{ paddingHorizontal: 20, marginTop: 30 }}>
			<Text style={[styles.h, { color: theme.text }]} accessibilityRole="header">
				Today's quests
			</Text>
			{quests.length === 3 && (
				<Text style={[styles.sub, { color: theme.textSecondary }]}>
					{left ? `Collect all three for ${QUEST_BONUS} XP more` : `All collected, ${QUEST_BONUS} XP bonus included`}
				</Text>
			)}
			{quests.map((q) => (
				<View key={q.id} style={styles.row}>
					<Ionicons
						name={(q.collected ? "checkmark-circle" : `${q.icon}-outline`) as any}
						size={24}
						color={q.collected ? theme.success : q.ready ? theme.primary : theme.textSecondary}
					/>
					<View style={{ flex: 1 }}>
						<Text style={[styles.title, { color: theme.text, opacity: q.collected ? 0.6 : 1 }]} numberOfLines={2}>
							{q.title}
						</Text>
						{q.target > 1 && !q.collected && (
							<View style={[styles.track, { backgroundColor: theme.surfaceLight }]}>
								<View style={{ width: `${(100 * q.done) / q.target}%`, height: 5, borderRadius: 3, backgroundColor: theme.primary }} />
							</View>
						)}
					</View>
					{q.collected ? (
						<Animated.View entering={FadeIn.duration(200)}>
							<Text style={[styles.xp, { color: theme.success }]}>+{q.xp}</Text>
							<LeafBurst color={theme.success} />
						</Animated.View>
					) : q.ready ? (
						<Animated.View entering={ZoomIn.springify().damping(16).stiffness(260).reduceMotion(ReduceMotion.System)}>
							<PressableScale
								onPress={() => collect(q.id)}
								style={[styles.collect, { backgroundColor: theme.primary }]}
								accessibilityRole="button"
								accessibilityLabel={`Collect ${q.xp} XP for ${q.title}`}
							>
								<Text style={{ fontSize: 14, fontWeight: "700", color: readableOn(theme.primary) }}>Collect {q.xp}</Text>
							</PressableScale>
						</Animated.View>
					) : (
						<Text style={[styles.xp, { color: theme.textSecondary }]}>{q.xp} XP</Text>
					)}
				</View>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	h: { fontSize: 20, fontWeight: "700" },
	sub: { fontSize: 14, lineHeight: 20, marginTop: 2, marginBottom: 6 },
	row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 58 },
	title: { fontSize: 16, lineHeight: 21, fontWeight: "600" },
	track: { height: 5, borderRadius: 3, marginTop: 7, overflow: "hidden" },
	xp: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
	collect: { height: 38, borderRadius: 13, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
});
