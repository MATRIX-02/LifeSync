import { clearOfNotch } from "@/src/components/SafeAreaFrame";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useGameStore, useIsBloom } from "@/src/context/gameStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useMoments } from "@/src/context/momentStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useGameProgress, useGameReady } from "@/src/hooks/useGameProgress";
import { nextStage, stageFor } from "@/src/services/game/xp";
import { labelOn } from "@/src/utils/color";
import React, { useEffect, useMemo, useState } from "react";
import { Image, Modal, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut as Fade, ReduceMotion, ZoomIn } from "react-native-reanimated";
import { PressableScale } from "@/src/components/PressableScale";
import { FadeOut } from "./BloomHero";
import { ART_RATIO } from "./CharacterArt";
import { LivingCharacter } from "./LivingCharacter";
import { LotusBloom } from "./LotusBloom";

/**
 * Mounted once at the root, so a workout or a transaction can level you up too.
 * Each level is celebrated once: undoing and redoing a tick stays quiet.
 */
export function LevelUpOverlay() {
	const bloom = useIsBloom();
	const ready = useGameReady();
	const game = useGameProgress();
	const { userId, level, player } = game;
	const seen = player?.seenLevel;
	const setSeenLevel = useGameStore((s) => s.setSeenLevel);
	const busy = useMoments((s) => !!s.current);
	const [reached, setReached] = useState<{ from: number; to: number } | null>(null);

	useEffect(() => {
		if (!ready || userId === "local") return;
		if (seen === undefined) {
			// First run: history already earned these levels.
			setSeenLevel(userId, level);
			return;
		}
		if (level <= seen) return;
		// Let the leaf and the XP bar finish first.
		const timer = setTimeout(() => {
			if (bloom) setReached({ from: seen, to: level });
			setSeenLevel(userId, level);
		}, 700);
		return () => clearTimeout(timer);
	}, [ready, userId, level, seen, bloom, setSeenLevel]);

	// One celebration at a time: the workout or money moment goes first.
	if (!bloom || !reached || busy) return null;
	return <Celebration {...reached} character={game.character} onClose={() => setReached(null)} />;
}

function Celebration({
	from,
	to,
	character,
	onClose,
}: {
	from: number;
	to: number;
	character: ReturnType<typeof useGameProgress>["character"];
	onClose: () => void;
}) {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const { width, height } = useWindowDimensions();
	const habits = useHabitStore((st) => st.habits);

	const before = stageFor(from);
	const stage = stageFor(to);
	const evolved = stage.id !== before.id;
	const next = nextStage(to);

	const petals = useMemo(() => {
		const colors = habits.filter((h) => !h.isArchived).map((h) => h.color).slice(0, 9);
		while (colors.length < 7) colors.push([theme.primary, theme.accent, theme.primaryLight][colors.length % 3]);
		return colors.map((color, i) => ({ key: String(i), color, progress: 1 }));
	}, [habits, theme]);

	// The old look holds for a beat, then gives way to the new one.
	const [shown, setShown] = useState(before);
	useEffect(() => {
		if (!evolved) return;
		const timer = setTimeout(() => setShown(stage), 1100);
		return () => clearTimeout(timer);
	}, [evolved, stage]);

	const sceneHeight = Math.min(height * 0.6, 560);
	const artHeight = Math.min(sceneHeight * 0.84, (width * 0.86) / ART_RATIO);
	const left = next ? next.from - to : 0;

	return (
		<Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
			<View style={s.screen} accessibilityViewIsModal>
				<View style={{ height: sceneHeight }}>
					<LotusBloom
						petals={petals}
						width={width}
						height={sceneHeight}
						length={Math.min(sceneHeight * 0.94, width * 1.08)}
						ground={theme.background}
						delay={120}
					/>
					<Animated.View
						key={shown.id}
						entering={
							shown === before
								? FadeInDown.delay(220).duration(520).reduceMotion(ReduceMotion.System)
								: ZoomIn.springify().damping(15).stiffness(170).reduceMotion(ReduceMotion.System)
						}
						exiting={Fade.duration(180)}
						style={[s.art, { left: (width - artHeight * ART_RATIO) / 2 }]}
					>
						<LivingCharacter
							character={character.id}
							stage={shown.id}
							height={artHeight}
							rest={shown === stage ? "happy" : "calm"}
							listens={false}
							play={!evolved || shown === stage ? { mood: "joy", key: shown.id, delay: evolved ? 260 : 700 } : undefined}
							touchable
							label={`Your character, ${shown.name}`}
						/>
					</Animated.View>
					<FadeOut color={theme.background} from={0.76} />
				</View>

				<View style={s.body}>
					<Text style={s.title}>{evolved ? `You're a ${stage.name}` : "Level up"}</Text>
					<Animated.Text
						style={s.level}
						entering={ZoomIn.delay(420).springify().damping(16).stiffness(190).reduceMotion(ReduceMotion.System)}
					>
						{to}
					</Animated.Text>
					<Animated.View entering={FadeIn.delay(600).duration(300)}>
						<Text style={s.text}>
							{evolved
								? "Your character has a new look."
								: next
									? `${left} ${left === 1 ? "level" : "levels"} until ${next.name}.`
									: "You've reached the final stage. Keep blooming."}
						</Text>
					</Animated.View>
					<PressableScale style={s.button} pressedScale={0.97} onPress={onClose} accessibilityRole="button">
						<Text style={s.buttonText}>Keep going</Text>
					</PressableScale>
				</View>
			</View>
		</Modal>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		screen: { flex: 1, backgroundColor: theme.background, justifyContent: "space-between", paddingTop: clearOfNotch(36) },
		art: { position: "absolute", bottom: 0 },
		body: { paddingHorizontal: 24, paddingBottom: 48 },
		title: { fontSize: 26, fontWeight: "800", color: theme.text },
		level: {
			fontFamily: BLOOM_DISPLAY,
			fontSize: 108,
			lineHeight: 112,
			letterSpacing: -5,
			color: theme.primary,
			includeFontPadding: false,
			transformOrigin: "0% 60%",
		},
		text: { fontSize: 16, lineHeight: 22, color: theme.textSecondary, marginBottom: 20 },
		button: {
			height: 54,
			borderRadius: 17,
			alignItems: "center",
			justifyContent: "center",
			backgroundColor: theme.primary,
		},
		buttonText: { fontSize: 17, fontWeight: "700", color: labelOn(theme.primary) },
	});
