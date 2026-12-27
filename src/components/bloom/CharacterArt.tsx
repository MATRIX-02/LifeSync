import type { CharacterId } from "@/src/constants/characters";
import { characterById, HEADS } from "@/src/constants/characters";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import type { StageId } from "@/src/services/game/xp";
import React from "react";
import { Image, StyleProp, StyleSheet, View, ViewStyle } from "react-native";

/** Width / height of every character file. */
export const ART_RATIO = 832 / 1024;

/** A head-and-shoulders crop of the character, the head the same size in every one. */
export function CharacterAvatar({
	character,
	stage,
	size,
	radius = size / 2,
	style,
	locked,
}: {
	character?: CharacterId;
	stage: StageId;
	size: number;
	radius?: number;
	style?: StyleProp<ViewStyle>;
	/** Silhouette, for a stage that hasn't been reached. */
	locked?: boolean;
}) {
	const c = characterById(character);
	const [middle, hair, chin] = HEADS[c.id][stage];
	// A border takes its width from the inside.
	const inner = size - 2 * (StyleSheet.flatten(style)?.borderWidth ?? 0);
	const h = (inner * 0.64) / (chin - hair);
	const w = h * ART_RATIO;
	const top = inner * 0.47 - (h * (hair + chin)) / 2;
	return (
		<View
			style={[
				{ width: size, height: size, borderRadius: radius, overflow: "hidden", backgroundColor: c.tint },
				style,
			]}
		>
			<Image
				source={c.art[stage]}
				style={[
					// Hair that runs off the picture has to stay near the rim, or its edge shows.
					{ width: w, height: h, position: "absolute", left: inner / 2 - w * middle, top: hair < 0.03 ? Math.min(top, inner * 0.03) : top },
					locked && { tintColor: "#000000", opacity: 0.3 },
				]}
				accessibilityIgnoresInvertColors
			/>
		</View>
	);
}

/** The signed-in user's character, for screen headers. */
export function MyCharacterAvatar({ size = 30 }: { size?: number }) {
	const { character, stage } = useGameProgress();
	return <CharacterAvatar character={character.id} stage={stage.id} size={size} />;
}
