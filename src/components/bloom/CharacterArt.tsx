import type { CharacterId } from "@/src/constants/characters";
import { characterById } from "@/src/constants/characters";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import type { StageId } from "@/src/services/game/xp";
import React from "react";
import { Image, StyleProp, View, ViewStyle } from "react-native";

/** Width / height of every character file. */
export const ART_RATIO = 832 / 1024;

/** A head-and-shoulders crop of the character. */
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
	const w = size * 1.18;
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
					{ width: w, height: w / ART_RATIO, position: "absolute", left: (size - w) / 2, top: 0 },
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
