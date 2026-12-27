import { PressableScale } from "@/src/components/PressableScale";
import { useLeagueStore } from "@/src/context/leagueStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { TIERS } from "@/src/services/leagueService";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LeagueCrest } from "./LeagueCrest";

/** Way into the league from Profile. Hidden until leagues are switched on. */
export function LeagueCard() {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const router = useRouter();
	const { status, table } = useLeagueStore();
	if (status !== "in" && status !== "out") return null;
	const me = table?.members.find((m) => m.me);

	return (
		<PressableScale
			pressedScale={0.98}
			style={s.card}
			onPress={() => router.push("/(tabs)/league" as any)}
			accessibilityRole="button"
		>
			<LeagueCrest tier={table?.tier ?? 0} size={62} />
			<View style={{ flex: 1 }}>
				<Text style={s.title}>{table ? `${TIERS[table.tier]} league` : "Weekly league"}</Text>
				<Text style={s.text}>
					{me ? `Place ${me.place} of ${table!.members.length}, ${me.points.toLocaleString()} points` : "Compete with up to 29 others"}
				</Text>
			</View>
			<Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
		</PressableScale>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		card: {
			flexDirection: "row",
			alignItems: "center",
			gap: 12,
			backgroundColor: theme.surface,
			borderRadius: 20,
			paddingHorizontal: 16,
			paddingVertical: 12,
			marginTop: 12,
		},
		title: { fontSize: 16, fontWeight: "700", color: theme.text },
		text: { fontSize: 13, color: theme.textSecondary, marginTop: 2, fontVariant: ["tabular-nums"] },
	});
