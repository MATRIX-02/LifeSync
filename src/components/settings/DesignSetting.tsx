import { CharacterAvatar } from "@/src/components/bloom/CharacterArt";
import { CharacterSheet } from "@/src/components/bloom/DesignChooser";
import { DesignPreviews } from "@/src/components/bloom/DesignPreviews";
import { useGameStore } from "@/src/context/gameStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

/** Settings > App design: Bloom or Classic, and the character. */
export function DesignSetting() {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const design = useGameStore((st) => st.design) ?? "classic";
	const setDesign = useGameStore((st) => st.setDesign);
	const { character, stage, level } = useGameProgress();
	const [picking, setPicking] = useState(false);

	return (
		<View style={s.wrap}>
			<DesignPreviews value={design} onChange={setDesign} />
			{design === "bloom" && (
				<TouchableOpacity style={s.row} onPress={() => setPicking(true)} activeOpacity={0.7} accessibilityRole="button">
					<CharacterAvatar character={character.id} stage={stage.id} size={44} radius={14} />
					<View style={{ flex: 1 }}>
						<Text style={s.label}>Your character</Text>
						<Text style={s.text}>
							Level {level} {stage.name}
						</Text>
					</View>
					<Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
				</TouchableOpacity>
			)}
			{picking && <CharacterSheet onClose={() => setPicking(false)} />}
		</View>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		wrap: { padding: 14 },
		row: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
		label: { fontSize: 15, fontWeight: "600", color: theme.text },
		text: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
	});
