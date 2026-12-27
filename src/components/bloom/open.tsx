import { PressableScale } from "@/src/components/PressableScale";
import { useIsBloom } from "@/src/context/gameStore";
import { Theme, useColors } from "@/src/context/themeContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface Spec<K> {
	/** Boxes that lose their box and sit straight on the page. */
	open?: K[];
	/** Boxes that become a line in a list. */
	row?: K[];
	/** Extra outlines and stripes that add nothing to what the words say. */
	hide?: K[];
}

const OPEN = {
	backgroundColor: "transparent",
	borderWidth: 0,
	borderLeftWidth: 0,
	borderRadius: 0,
	paddingHorizontal: 0,
	shadowOpacity: 0,
	elevation: 0,
} as const;

/** The same styles without the boxes. */
export function openUp<T extends object>(styles: T, theme: Theme, spec: Spec<keyof T>): T {
	const out: any = { ...styles };
	for (const k of spec.open ?? []) out[k] = { ...out[k], ...OPEN };
	for (const k of spec.row ?? []) {
		out[k] = {
			...out[k],
			...OPEN,
			paddingVertical: 14,
			marginBottom: 0,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: theme.border,
		};
	}
	for (const k of spec.hide ?? []) out[k] = { display: "none" };
	return out;
}

/** Bloom drops the boxes; Classic gets its styles back untouched. */
export function useOpenStyles<T extends object>(styles: T, theme: Theme, spec: Spec<keyof T>): T {
	return useIsBloom() ? openUp(styles, theme, spec) : styles;
}

export interface Door {
	label: string;
	hint: string;
	icon: string;
	onPress: () => void;
}

/** Rows that open the pages behind this one, each saying what's waiting there. */
export function Doors({ items, inset = 20 }: { items: Door[]; inset?: number }) {
	const theme = useColors();
	return (
		<View style={{ marginVertical: 14 }}>
			{items.map((d) => (
				<PressableScale
					key={d.label}
					onPress={d.onPress}
					pressedScale={0.98}
					accessibilityRole="button"
					style={{ flexDirection: "row", alignItems: "center", gap: 15, minHeight: 62, paddingHorizontal: inset }}
				>
					<Ionicons name={d.icon as any} size={24} color={theme.primary} />
					<View style={{ flex: 1 }}>
						<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{d.label}</Text>
						<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }} numberOfLines={1}>
							{d.hint}
						</Text>
					</View>
					<Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
				</PressableScale>
			))}
		</View>
	);
}
