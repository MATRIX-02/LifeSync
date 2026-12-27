import { useColors } from "@/src/context/themeContext";
import { inkOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { AlertButton, AlertConfig } from "../CustomAlert";
import { PressableScale } from "../PressableScale";

/** What the shared alert says and offers, in Bloom. CustomAlert keeps the timing and the backdrop. */
export function BloomAlert({ config, buttons, onPress }: { config: AlertConfig | null; buttons: AlertButton[]; onPress: (button: AlertButton) => void }) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const mark = config?.type === "success" ? (["checkmark-circle", theme.success] as const) : config?.type === "error" ? (["alert-circle", theme.error] as const) : config?.type === "warning" ? (["warning", theme.warning] as const) : null;
	// Long words or many choices don't fit side by side.
	const stacked = buttons.length > 2 || buttons.some((b) => b.text.length > 15);
	const order = stacked ? [...buttons.filter((b) => b.style !== "cancel"), ...buttons.filter((b) => b.style === "cancel")] : buttons;
	const main = [...buttons].reverse().find((b) => b.style !== "cancel") ?? buttons[buttons.length - 1];

	return (
		<View style={[styles.card, { width: Math.min(width - 40, 400), backgroundColor: theme.background }]} accessibilityViewIsModal>
			<View style={styles.head}>
				{mark && <Ionicons name={mark[0]} size={25} color={mark[1]} style={{ marginTop: 2 }} />}
				<Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
					{config?.title}
				</Text>
			</View>
			{!!config?.message && <Text style={[styles.message, { color: theme.textSecondary }]}>{config.message}</Text>}
			<View style={[styles.buttons, stacked && styles.stacked]}>
				{order.map((b, i) => {
					const filled = b === main;
					const fill = b.style === "destructive" ? theme.error : theme.primary;
					return (
						<View key={i} style={stacked ? null : { flex: 1 }}>
							<PressableScale onPress={() => onPress(b)} pressedScale={0.97} accessibilityRole="button" style={[styles.button, filled && { backgroundColor: fill }]}>
								<Text style={{ fontSize: 16, fontWeight: "700", textAlign: "center", color: filled ? inkOn(fill) : b.style === "cancel" ? theme.text : fill }}>{b.text}</Text>
							</PressableScale>
						</View>
					);
				})}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	card: { borderRadius: 28, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 18 },
	head: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
	title: { flex: 1, fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.4 },
	message: { fontSize: 16, lineHeight: 23, marginTop: 8 },
	buttons: { flexDirection: "row", gap: 8, marginTop: 22 },
	stacked: { flexDirection: "column", gap: 4 },
	button: { minHeight: 50, borderRadius: 16, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
});
