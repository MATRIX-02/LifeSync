import { clearOfNotch } from "@/src/components/SafeAreaFrame";
import { PressableScale } from "@/src/components/PressableScale";
import type { CharacterId } from "@/src/constants/characters";
import { useAuthStore } from "@/src/context/authStore";
import { AppDesign, useGameStore } from "@/src/context/gameStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useGameProgress, useGameReady } from "@/src/hooks/useGameProgress";
import { useLookKnown } from "@/src/services/lookSync";
import { labelOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSegments } from "expo-router";
import React, { useMemo, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CharacterPicker } from "./CharacterPicker";
import { DesignPreviews } from "./DesignPreviews";

/** Asked once, after the update: keep Classic or switch to Bloom. */
export function DesignChooser() {
	const design = useGameStore((s) => s.design);
	const signedIn = useAuthStore((s) => !!s.user);
	const inApp = useSegments()[0] === "(tabs)";
	const ready = useGameReady();
	// The account may already know: then there is nothing to ask.
	const known = useLookKnown(useAuthStore((s) => s.user?.id));
	if (design !== null || !signedIn || !inApp || !ready || !known) return null;
	return <Chooser />;
}

function Chooser() {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const { height } = useWindowDimensions();
	const { userId, level, stage, character } = useGameProgress();
	const setDesign = useGameStore((st) => st.setDesign);
	const setCharacter = useGameStore((st) => st.setCharacter);
	const [step, setStep] = useState<"design" | "character">("design");
	const [picked, setPicked] = useState<AppDesign>("bloom");
	const [look, setLook] = useState<CharacterId>(character.id);

	const next = () => {
		if (step === "design" && picked === "bloom") return setStep("character");
		if (picked === "bloom") setCharacter(userId, look);
		setDesign(picked);
	};

	return (
		<Sheet
			// Back goes one step back; there's nothing to dismiss to on the first.
			onBack={step === "character" ? () => setStep("design") : undefined}
			title={step === "design" ? "LifeSync has a new look" : "Choose your character"}
			text={
				step === "design"
					? "Pick the one you like. You can switch any time in Settings, and your data stays the same."
					: level > 1
						? `Everything you've already done counts, so you start at level ${level} as a ${stage.name}.`
						: "Finish habits and workouts to level up and change your look."
			}
			action={step === "character" ? `Start at level ${level}` : picked === "bloom" ? "Continue with Bloom" : "Keep Classic"}
			onAction={next}
			s={s}
			theme={theme}
		>
			{step === "design" ? (
				<DesignPreviews value={picked} onChange={setPicked} height={Math.round(Math.min(400, height * 0.42))} />
			) : (
				<CharacterPicker value={look} stage={stage.id} onChange={setLook} />
			)}
		</Sheet>
	);
}

/** Settings: change the character later. */
export function CharacterSheet({ onClose }: { onClose: () => void }) {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const { userId, stage, character } = useGameProgress();
	const setCharacter = useGameStore((st) => st.setCharacter);
	const [look, setLook] = useState<CharacterId>(character.id);
	return (
		<Sheet
			onBack={onClose}
			title="Your character"
			text="Your level and XP stay the same."
			action="Save"
			onAction={() => {
				setCharacter(userId, look);
				onClose();
			}}
			s={s}
			theme={theme}
		>
			<CharacterPicker value={look} stage={stage.id} onChange={setLook} />
		</Sheet>
	);
}

function Sheet({
	title,
	text,
	action,
	onAction,
	onBack,
	children,
	s,
	theme,
}: {
	title: string;
	text: string;
	action: string;
	onAction: () => void;
	onBack?: () => void;
	children: React.ReactNode;
	s: ReturnType<typeof createStyles>;
	theme: Theme;
}) {
	const insets = useSafeAreaInsets();
	return (
		<Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onBack?.()}>
			<View style={[s.screen, { paddingTop: clearOfNotch(40) }]}>
				<ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
					{onBack && (
						<TouchableOpacity style={s.back} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back">
							<Ionicons name="arrow-back" size={24} color={theme.text} />
						</TouchableOpacity>
					)}
					<Text style={s.title}>{title}</Text>
					<Text style={s.text}>{text}</Text>
					{children}
				</ScrollView>
				<View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 28) }]}>
					<PressableScale style={s.button} pressedScale={0.97} onPress={onAction} accessibilityRole="button">
						<Text style={s.buttonText}>{action}</Text>
					</PressableScale>
				</View>
			</View>
		</Modal>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		screen: { flex: 1, backgroundColor: theme.background },
		content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
		back: { width: 44, height: 44, justifyContent: "center", marginLeft: -2, marginBottom: 4 },
		title: { fontSize: 28, lineHeight: 34, fontWeight: "800", color: theme.text },
		text: { fontSize: 15, lineHeight: 22, color: theme.textSecondary, marginTop: 6, marginBottom: 22 },
		footer: { paddingHorizontal: 20, paddingTop: 12 },
		button: {
			height: 54,
			borderRadius: 17,
			alignItems: "center",
			justifyContent: "center",
			backgroundColor: theme.primary,
		},
		buttonText: { fontSize: 17, fontWeight: "700", color: labelOn(theme.primary) },
	});
