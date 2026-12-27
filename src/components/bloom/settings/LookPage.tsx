import { Alert } from "@/src/components/CustomAlert";
import { PressableScale } from "@/src/components/PressableScale";
import { AppIconPicker } from "@/src/components/settings/AppIconPicker";
import { AccentColorPicker, TextSizePicker } from "@/src/components/settings/AppearanceOptions";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { SCENES, useDayPart } from "@/src/constants/scenes";
import { useGameStore } from "@/src/context/gameStore";
import { Theme, THEMES, ThemeId, useTheme } from "@/src/context/themeContext";
import { PLACES } from "@/src/data/habitPlaces";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { CharacterAvatar } from "../CharacterArt";
import { CharacterSheet } from "../DesignChooser";
import { petalPath } from "../LotusBloom";
import { Head } from "../train/BloomTrain";
import { Choice, Line, Note, Page } from "./parts";
import { MODULES, shortName, useOnModules } from "./status";

type Light = "light" | "dark" | "system";

/** How the app looks, with a small Habits screen on top that changes as you choose. */
export function LookPage({ onBack }: { onBack: () => void }) {
	const { theme, isDark, themeMode, setThemeMode, toggleTheme } = useTheme();
	const setDesign = useGameStore((s) => s.setDesign);
	const { character, stage, level } = useGameProgress();
	const [picking, setPicking] = useState(false);

	const light: Light = themeMode === "system" ? "system" : isDark ? "dark" : "light";
	const setLight = (next: Light) => {
		if (next === light) return;
		if (next === "system") setThemeMode("system");
		else if (light === "system") setThemeMode(next === "dark" ? "lotus" : "lotus-light");
		else toggleTheme();
	};
	const themes = THEMES.filter((t) => t.colors.mode === light);
	const classic = () =>
		Alert.alert("Switch to Classic?", "You get the design from before, without the character and levels on screen. Your XP keeps counting, and you can come back from Settings.", [
			{ text: "Stay in Bloom", style: "cancel" },
			{ text: "Use Classic", onPress: () => setDesign("classic") },
		]);

	return (
		<Page title="Look" onBack={onBack} pinned={<Preview theme={theme} />}>
			<Head text="Theme" />
			<Choice<Light>
				items={[
					{ key: "light", label: "Light" },
					{ key: "dark", label: "Dark" },
					{ key: "system", label: "Like phone" },
				]}
				value={light}
				onChange={setLight}
			/>
			{light === "system" ? (
				<Note>Lotus, light or dark to match your phone. Pick Light or Dark to see every theme.</Note>
			) : (
				// Opens on the chosen one.
				<ScrollView key={light} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.themes} contentOffset={{ x: Math.max(0, themes.findIndex((t) => t.id === themeMode) * 82 - 120), y: 0 }}>
					{themes.map((t) => (
						<Swatch key={t.id} id={t.id} name={shortName(t.name)} colors={t.colors} on={t.id === themeMode} theme={theme} onPress={setThemeMode} />
					))}
				</ScrollView>
			)}

			<Head text="Accent colour" />
			<AccentColorPicker bare />
			<Head text="Text size" />
			<TextSizePicker bare />
			<AppIconPicker header={<Head text="App icon" />} />

			<Head text="Design" />
			<PressableScale onPress={() => setPicking(true)} pressedScale={0.98} style={styles.me} accessibilityRole="button">
				<CharacterAvatar character={character.id} stage={stage.id} size={46} radius={15} />
				<View style={{ flex: 1 }}>
					<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>Your character</Text>
					<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }}>
						Level {level} {stage.name}
					</Text>
				</View>
				<Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
			</PressableScale>
			<Line label="Switch to Classic" hint="The design from before Bloom" icon="swap-horizontal-outline" onPress={classic} />
			{picking && <CharacterSheet onClose={() => setPicking(false)} />}
		</Page>
	);
}

/** A theme as a lotus on its own ground. */
function Swatch({ id, name, colors, on, theme, onPress }: { id: ThemeId; name: string; colors: Theme; on: boolean; theme: Theme; onPress: (id: ThemeId) => void }) {
	return (
		<PressableScale onPress={() => onPress(id)} pressedScale={0.94} style={{ alignItems: "center", width: 74 }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name}>
			<View style={[styles.ring, on && { borderColor: theme.primary }]}>
				<View style={[styles.ground, { backgroundColor: colors.background, borderColor: colors.border }]}>
					<Svg width={56} height={56} viewBox="0 0 56 56">
						{([[-52, colors.accent], [52, colors.accent], [0, colors.primary]] as const).map(([turn, fill]) => (
							<Path key={turn} d={petalPath(8, 28)} fill={fill} x={20} y={14} rotation={turn} origin="8, 28" />
						))}
					</Svg>
				</View>
			</View>
			<Text style={{ fontSize: 13, marginTop: 5, fontWeight: on ? "700" : "500", color: on ? theme.text : theme.textSecondary }} numberOfLines={1}>
				{name}
			</Text>
		</PressableScale>
	);
}

const W = 196;
const ROWS = [
	{ name: "Drink water", art: PLACES.glass, done: true },
	{ name: "Read 10 pages", art: PLACES.books, done: false },
];

/** The Habits screen, small, in the theme and text size in use. */
function Preview({ theme }: { theme: Theme }) {
	const part = useDayPart();
	const on = useOnModules();
	const { character, stage } = useGameProgress();
	return (
		<View style={{ alignItems: "center", paddingVertical: 8 }} accessible accessibilityLabel="Preview of the app with these choices">
			<View style={[styles.phone, { backgroundColor: theme.background, borderColor: theme.border }]}>
				<View style={{ height: 66, overflow: "hidden" }}>
					<Image source={SCENES[part]} style={{ width: W, height: W, position: "absolute", top: -56 }} />
					<Text style={styles.title}>Today</Text>
				</View>
				{ROWS.map((r) => (
					<View key={r.name} style={{ height: 50, overflow: "hidden" }}>
						<Image source={r.done ? r.art.day : r.art.moon} style={{ width: W, height: (W * 640) / 1080, position: "absolute", top: -16 }} />
						<Text style={styles.habit} numberOfLines={1}>
							{r.name}
						</Text>
						<View style={[styles.tick, { borderColor: theme.primary, backgroundColor: r.done ? theme.primary : "#070B1C66" }]}>
							{r.done && <Ionicons name="checkmark" size={12} color={readableOn(theme.primary)} />}
						</View>
					</View>
				))}
				<View style={styles.words}>
					<Text style={{ fontSize: 12, fontWeight: "700", color: theme.text }}>1 of 2 open</Text>
					<Text style={{ fontSize: 10.5, color: theme.textSecondary }}>5 days in a row</Text>
				</View>
				<View style={[styles.bar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
					{on.slice(0, 2).map((m, i) => (
						<Ionicons key={m} name={(i ? `${MODULES[m].icon}-outline` : MODULES[m].icon) as any} size={13} color={i ? theme.textMuted : theme.primary} />
					))}
					<View style={[styles.plus, { backgroundColor: theme.primary }]}>
						<Ionicons name="add" size={14} color={readableOn(theme.primary)} />
					</View>
					{on[2] && <Ionicons name={`${MODULES[on[2]].icon}-outline` as any} size={13} color={theme.textMuted} />}
					<CharacterAvatar character={character.id} stage={stage.id} size={15} radius={6} />
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	themes: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
	ring: { padding: 3, borderRadius: 34, borderWidth: 2.5, borderColor: "transparent" },
	ground: { width: 58, height: 58, borderRadius: 29, borderWidth: 1, overflow: "hidden" },
	me: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, paddingHorizontal: 20 },
	phone: { width: W + 6, borderRadius: 24, borderWidth: 3, overflow: "hidden" },
	title: { fontFamily: BLOOM_DISPLAY, fontSize: 15, letterSpacing: -0.4, color: "#FFFFFF", marginTop: 12, marginLeft: 12, textShadowColor: "#070B1CAA", textShadowRadius: 6 },
	habit: { fontSize: 12.5, fontWeight: "700", color: "#FFFFFF", position: "absolute", left: 12, right: 44, top: 16 },
	tick: { position: "absolute", right: 12, top: 14, width: 21, height: 21, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
	words: { height: 42, paddingHorizontal: 12, justifyContent: "center" },
	bar: { height: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-around", borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8 },
	plus: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
