import type { CharacterId } from "@/src/constants/characters";
import { characterById, HEADS } from "@/src/constants/characters";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { useReactions } from "@/src/context/reactionStore";
import type { StageId } from "@/src/services/game/xp";
import React, { useEffect } from "react";
import { Image, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Face, Faces } from "./Faces";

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
	face,
}: {
	character?: CharacterId;
	stage: StageId;
	size: number;
	radius?: number;
	style?: StyleProp<ViewStyle>;
	/** Silhouette, for a stage that hasn't been reached. */
	locked?: boolean;
	/** An expression over the usual one; null keeps them ready but hidden. */
	face?: Face | null;
}) {
	const c = characterById(character);
	const [middle, hair, chin] = HEADS[c.id][stage];
	// A border takes its width from the inside.
	const inner = size - 2 * (StyleSheet.flatten(style)?.borderWidth ?? 0);
	const h = (inner * 0.64) / (chin - hair);
	const w = h * ART_RATIO;
	const wanted = inner * 0.47 - (h * (hair + chin)) / 2;
	// Hair that runs off the picture has to stay near the rim, or its edge shows.
	const top = hair < 0.03 ? Math.min(wanted, inner * 0.03) : wanted;
	const left = inner / 2 - w * middle;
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
					{ width: w, height: h, position: "absolute", left, top },
					locked && { tintColor: "#000000", opacity: 0.3 },
				]}
				accessibilityIgnoresInvertColors
			/>
			{face !== undefined && (
				<View style={{ position: "absolute", left, top, width: w, height: h }}>
					<Faces character={c.id} stage={stage} width={w} height={h} face={face} />
				</View>
			)}
		</View>
	);
}

/** The signed-in user's character, for screen headers. It reacts like the big one, only smaller. */
export function MyCharacterAvatar({ size = 30 }: { size?: number }) {
	const { character, stage } = useGameProgress();
	const now = useReactions((s) => s.current);
	const id = now?.id;
	const mood = now?.mood;
	const lift = useSharedValue(0);
	const scale = useSharedValue(1);
	useEffect(() => {
		if (!id) return;
		const calm = { reduceMotion: ReduceMotion.System };
		if (mood === "joy" || mood === "happy") {
			lift.value = withSequence(withTiming(-size * (mood === "joy" ? 0.24 : 0.14), { duration: 160, ...calm }), withSpring(0, { damping: 9, stiffness: 260, ...calm }));
			scale.value = withSequence(withTiming(1.14, { duration: 160, ...calm }), withSpring(1, { damping: 11, stiffness: 240, ...calm }));
		} else if (mood === "worry" || mood === "sad") {
			scale.value = withSequence(withTiming(0.9, { duration: 240, ...calm }), withTiming(0.9, { duration: 1500 }), withTiming(1, { duration: 400, ...calm }));
		}
	}, [id, lift, mood, scale, size]);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }, { scale: scale.value }] }));
	return (
		<Animated.View style={style}>
			<CharacterAvatar character={character.id} stage={stage.id} size={size} face={!mood || mood === "calm" ? null : mood} />
		</Animated.View>
	);
}
