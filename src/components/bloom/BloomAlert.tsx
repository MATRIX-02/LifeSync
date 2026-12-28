import { useColors } from "@/src/context/themeContext";
import { labelOn, mix } from "@/src/utils/color";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import React from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import type { AlertButton, AlertConfig } from "../CustomAlert";
import { PressableScale } from "../PressableScale";
import { petalPath } from "./LotusBloom";

type Flower = "open" | "bud" | "wilting" | "half";
const W = 132;
const H = 78;
/** Where each petal leans, back ones first, and how long it is. */
const FLOWERS: Record<Flower, [angle: number, length: number][]> = {
	open: [[-68, 44], [68, 44], [-36, 56], [36, 56], [0, 64]],
	half: [[-34, 46], [34, 46], [-17, 56], [17, 56], [0, 62]],
	bud: [[-13, 50], [13, 50], [0, 60]],
	wilting: [[-84, 44], [-50, 50], [46, 48], [-10, 54]],
};

/** The lotus says what kind of question it is: open for good news, a bud when something isn't right yet, dropping a petal when something will be gone. */
function Mark({ flower, color, ground }: { flower: Flower; color: string; ground: string }) {
	const petals = FLOWERS[flower];
	return (
		<Svg width={W} height={H} style={{ alignSelf: "center", marginBottom: 14 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
			{petals.map(([angle, l], i) => {
				const w = l * 0.27;
				return (
					<G key={i} transform={`rotate(${angle} ${W / 2} ${H - 6}) translate(${W / 2 - w} ${H - 6 - l})`}>
						<Path d={petalPath(w, l)} fill={mix(color, ground, 0.5 - (i / petals.length) * 0.5)} stroke={ground} strokeWidth={2} />
					</G>
				);
			})}
			{flower === "wilting" && (
				<G transform={`translate(${W - 20} ${H - 11}) rotate(76) translate(-9 -18)`}>
					<Path d={petalPath(9, 36)} fill={mix(color, ground, 0.25)} />
				</G>
			)}
		</Svg>
	);
}

/** What the shared alert says and offers, in Bloom. CustomAlert keeps the timing and the backdrop. */
export function BloomAlert({ config, buttons, onPress }: { config: AlertConfig | null; buttons: AlertButton[]; onPress: (button: AlertButton) => void }) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const gone = buttons.some((b) => b.style === "destructive");
	// Many callers only say what went wrong in the title.
	const wrong = config?.type === "error" || /^(error|not saved|failed|couldn.t)/i.test(config?.title ?? "");
	const good = config?.type === "success" || /^(success|done|saved)/i.test(config?.title ?? "");
	const [flower, color]: [Flower, string] = gone
		? ["wilting", theme.error]
		: wrong
			? ["bud", theme.error]
			: config?.type === "warning"
				? ["bud", theme.warning]
				: good
					? ["open", theme.success]
					: ["half", theme.primary];
	// Long words or many choices don't fit side by side.
	const stacked = buttons.length > 2 || buttons.some((b) => b.text.length > 15);
	const order = stacked ? [...buttons.filter((b) => b.style !== "cancel"), ...buttons.filter((b) => b.style === "cancel")] : buttons;
	const choices = buttons.filter((b) => b.style !== "cancel");
	// Deleting only stands out when it's the one thing asked. Beside a milder choice, that one does.
	const main = (choices.length > 1 && gone ? choices.find((b) => b.style !== "destructive") : choices[choices.length - 1]) ?? buttons[buttons.length - 1];

	return (
		<View style={[styles.card, { width: Math.min(width - 40, 400), backgroundColor: theme.background }]} accessibilityViewIsModal>
			<Mark flower={flower} color={color} ground={theme.background} />
			<Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
				{config?.title}
			</Text>
			{!!config?.message && <Text style={[styles.message, { color: theme.textSecondary }]}>{config.message}</Text>}
			<View style={[styles.buttons, stacked && styles.stacked]}>
				{order.map((b, i) => {
					const filled = b === main;
					const fill = b.style === "destructive" ? theme.error : theme.primary;
					return (
						<View key={i} style={stacked ? null : { flex: 1 }}>
							<PressableScale onPress={() => onPress(b)} pressedScale={0.97} accessibilityRole="button" style={[styles.button, filled && { backgroundColor: fill }]}>
								<Text style={{ fontSize: 16, fontWeight: "700", textAlign: "center", color: filled ? labelOn(fill) : b.style === "cancel" ? theme.text : fill }}>{b.text}</Text>
							</PressableScale>
						</View>
					);
				})}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	card: { borderRadius: 32, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 18 },
	title: { fontFamily: BLOOM_DISPLAY, fontSize: 23, lineHeight: 29, letterSpacing: -0.6, textAlign: "center" },
	message: { fontSize: 16, lineHeight: 23, marginTop: 8, textAlign: "center" },
	buttons: { flexDirection: "row", gap: 8, marginTop: 24 },
	stacked: { flexDirection: "column", gap: 4 },
	button: { minHeight: 52, borderRadius: 26, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
});
