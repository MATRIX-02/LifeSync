import { PressableScale } from "@/src/components/PressableScale";
import { useColors } from "@/src/context/themeContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { PageHeader } from "../world/World";

/** A page behind Settings. `pinned` stays put while the rest scrolls. */
export function Page({ title, onBack, right, pinned, children }: { title: string; onBack: () => void; right?: ReactNode; pinned?: ReactNode; children: ReactNode }) {
	const theme = useColors();
	return (
		<View style={{ flex: 1, backgroundColor: theme.background }}>
			<PageHeader title={title} onBack={onBack} right={right} />
			{pinned}
			<ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
				{children}
			</ScrollView>
		</View>
	);
}

/** One setting: what it is, how it stands, and what a tap does. */
export function Line({
	label,
	hint,
	icon,
	color,
	onPress,
	right,
	disabled,
}: {
	label: string;
	hint?: string;
	icon?: string;
	color?: string;
	onPress?: () => void;
	right?: ReactNode;
	disabled?: boolean;
}) {
	const theme = useColors();
	const body = (
		<>
			{icon && <Ionicons name={icon as any} size={23} color={color ?? theme.primary} />}
			<View style={{ flex: 1 }}>
				<Text style={[styles.label, { color: color ?? theme.text }]}>{label}</Text>
				{!!hint && <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text>}
			</View>
			{right ?? (onPress && <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />)}
		</>
	);
	if (!onPress) return <View style={styles.line}>{body}</View>;
	return (
		<PressableScale onPress={onPress} disabled={disabled} pressedScale={0.98} style={[styles.line, disabled && { opacity: 0.5 }]} accessibilityRole="button">
			{body}
		</PressableScale>
	);
}

export function Toggle({ label, hint, icon, value, onChange }: { label: string; hint?: string; icon?: string; value: boolean; onChange: (on: boolean) => void }) {
	const theme = useColors();
	return (
		<Line
			label={label}
			hint={hint}
			icon={icon}
			right={<Switch value={value} onValueChange={onChange} trackColor={{ true: theme.primary, false: theme.border }} thumbColor="#FFFFFF" accessibilityLabel={label} />}
		/>
	);
}

export function Note({ children }: { children: ReactNode }) {
	const theme = useColors();
	return <Text style={[styles.note, { color: theme.textSecondary }]}>{children}</Text>;
}

/** A few choices side by side, one of them on. */
export function Choice<K extends string | number>({ items, value, onChange }: { items: { key: K; label: string }[]; value: K; onChange: (key: K) => void }) {
	const theme = useColors();
	return (
		<View style={[styles.choice, { backgroundColor: theme.surfaceLight }]} accessibilityRole="radiogroup">
			{items.map((i) => {
				const on = i.key === value;
				return (
					<View key={i.key} style={{ flex: 1 }}>
						<PressableScale
							onPress={() => onChange(i.key)}
							pressedScale={0.96}
							style={[styles.option, on && { backgroundColor: theme.background }]}
							accessibilityRole="radio"
							accessibilityState={{ checked: on }}
							accessibilityLabel={i.label}
						>
							<Text style={{ fontSize: 15, fontWeight: on ? "700" : "500", color: on ? theme.text : theme.textSecondary }} numberOfLines={1}>
								{i.label}
							</Text>
						</PressableScale>
					</View>
				);
			})}
		</View>
	);
}

/** "2 hours ago" */
export function ago(at?: string): string | null {
	const then = at ? new Date(at).getTime() : NaN;
	if (isNaN(then)) return null;
	const minutes = Math.floor((Date.now() - then) / 60000);
	const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
	if (minutes < 1) return "just now";
	if (minutes < 60) return say(minutes, "minute");
	if (minutes < 60 * 24) return say(Math.floor(minutes / 60), "hour");
	if (minutes < 60 * 24 * 7) return say(Math.floor(minutes / 1440), "day");
	return `on ${new Date(then).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

const styles = StyleSheet.create({
	line: { flexDirection: "row", alignItems: "center", gap: 15, minHeight: 62, paddingHorizontal: 20, paddingVertical: 8 },
	label: { fontSize: 16, fontWeight: "600" },
	hint: { fontSize: 14, lineHeight: 20 },
	note: { fontSize: 14, lineHeight: 21, paddingHorizontal: 20, marginTop: 10, marginBottom: 8 },
	choice: { flexDirection: "row", marginHorizontal: 20, padding: 4, borderRadius: 16, marginVertical: 8 },
	option: { height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
