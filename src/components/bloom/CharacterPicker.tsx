import { CharacterId, characterById, charactersFor } from "@/src/constants/characters";
import { useAuthStore } from "@/src/context/authStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { STAGES, StageId } from "@/src/services/game/xp";
import React, { useMemo } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ReduceMotion } from "react-native-reanimated";
import { PressableScale } from "@/src/components/PressableScale";
import { FadeOut } from "./BloomHero";
import { ART_RATIO, CharacterAvatar } from "./CharacterArt";
import { LivingCharacter } from "./LivingCharacter";
import { LotusBloom } from "./LotusBloom";

const SHADES = [0, 1, 2, 3, 4, 5, 6];

/** Choose a look, and see how it changes as you level up. */
export function CharacterPicker({
	value,
	stage,
	onChange,
}: {
	value: CharacterId;
	/** The user's current stage, shown large. */
	stage: StageId;
	onChange: (id: CharacterId) => void;
}) {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const { width, height } = useWindowDimensions();
	const email = useAuthStore((st) => st.user?.email);
	const looks = useMemo(() => charactersFor(email), [email]);
	const character = characterById(value);
	const scene = Math.min(280, height * 0.32);
	const art = scene * 0.94;
	const tile = Math.floor((width - 40 - 2 * 10) / 3);
	const petals = useMemo(
		() => SHADES.map((i) => ({ key: String(i), color: character.tint, progress: i % 2 ? 0.75 : 1 })),
		[character],
	);

	return (
		<View>
			<View style={{ height: scene, marginHorizontal: -20 }}>
				<LotusBloom petals={petals} width={width} height={scene} length={Math.min(scene, width * 0.66)} ground={theme.background} />
				<Animated.View
					key={value}
					entering={FadeInDown.duration(320).reduceMotion(ReduceMotion.System)}
					style={{ position: "absolute", bottom: 0, left: (width - art * ART_RATIO) / 2 }}
				>
					<LivingCharacter character={value} stage={stage} height={art} listens={false} play={{ mood: "happy", key: value, delay: 340 }} touchable label={character.label} />
				</Animated.View>
				<FadeOut color={theme.background} from={0.76} />
			</View>

			<Animated.View key={`${value}-stages`} entering={FadeIn.duration(220)} style={s.stages}>
				{STAGES.map((st) => (
					<View key={st.id} style={s.stage}>
						<CharacterAvatar character={value} stage={st.id} size={58} radius={16} style={st.id === stage ? s.current : s.other} />
						<Text style={[s.stageName, st.id === stage && { color: theme.text }]}>{st.name}</Text>
						<Text style={s.stageLevel}>Level {st.from}</Text>
					</View>
				))}
			</Animated.View>

			<View style={s.grid} accessibilityRole="radiogroup">
				{looks.map((c) => (
					<PressableScale
						key={c.id}
						pressedScale={0.96}
						onPress={() => onChange(c.id)}
						accessibilityRole="radio"
						accessibilityState={{ checked: c.id === value }}
						accessibilityLabel={c.label}
						style={[s.tile, { width: tile }, c.id === value && { borderColor: theme.primary }]}
					>
						<CharacterAvatar character={c.id} stage={stage} size={tile - 10} radius={15} />
					</PressableScale>
				))}
			</View>
		</View>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		stages: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, marginBottom: 18 },
		stage: { alignItems: "center", flex: 1 },
		current: { borderWidth: 3, borderColor: theme.primary },
		other: { opacity: 0.85 },
		stageName: { fontSize: 12, fontWeight: "600", color: theme.textSecondary, marginTop: 6 },
		stageLevel: { fontSize: 11, color: theme.textSecondary, marginTop: 1 },
		grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
		tile: { padding: 2, borderWidth: 3, borderColor: "transparent", borderRadius: 21, alignItems: "center" },
	});
