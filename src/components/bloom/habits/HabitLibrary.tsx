import { PressableScale } from "@/src/components/PressableScale";
import { SCENES } from "@/src/constants/scenes";
import { useColors } from "@/src/context/themeContext";
import { HabitPreset, PRESET_GROUPS, PRESET_PATHS, PresetGroup, presetById } from "@/src/data/habitPresets";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Sheet } from "../world/Sheet";

export interface Pick {
	preset: HabitPreset;
	group: PresetGroup;
}

interface Props {
	visible: boolean;
	/** Names already in use, so nothing is added twice. */
	taken: Set<string>;
	onClose: () => void;
	/** Adds at once. Resolves to how many were added. */
	onAdd: (picks: Pick[]) => Promise<number>;
	/** Opens the full form, filled in. */
	onEdit: (pick: Pick) => void;
	onBlank: () => void;
}

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const when = (p: HabitPreset) => {
	const days = !p.days ? "Every day" : p.days.length === 5 && !p.days.includes(0) && !p.days.includes(6) ? "Weekdays" : p.days.map((d) => DAY[d]).join(", ");
	return p.times ? `${days}, ${p.times.length} times` : `${days}, ${p.time.replace(/^0/, "")}`;
};

/** Ready-made habits: whole sets first, then one by one. */
export function HabitLibrary({ visible, taken, onClose, onAdd, onEdit, onBlank }: Props) {
	const theme = useColors();
	const [open, setOpen] = useState<string>("morning");
	const [busy, setBusy] = useState<string | null>(null);
	const has = (name: string) => taken.has(name.trim().toLowerCase());

	const add = async (id: string, picks: Pick[]) => {
		if (busy) return;
		setBusy(id);
		await onAdd(picks);
		setBusy(null);
	};

	return (
		<Sheet visible={visible} title="Plant a habit" onClose={onClose}>
			<Pressable onPress={onBlank} style={styles.blank} accessibilityRole="button">
				<Ionicons name="create-outline" size={22} color={theme.primary} />
				<Text style={[styles.blankText, { color: theme.primary }]}>Make your own</Text>
			</Pressable>

			<Text style={[styles.h, { color: theme.text }]}>Sets that belong together</Text>
			<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22 }} contentContainerStyle={{ paddingHorizontal: 22, gap: 12 }}>
				{PRESET_PATHS.map((path) => {
					const picks = path.presets.map(presetById).filter((p): p is Pick => !!p && !has(p.preset.name));
					return (
						<View key={path.id} style={styles.set}>
							<Image source={SCENES[path.scene]} style={styles.setArt} resizeMode="cover" />
							<Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
								<Defs>
									<LinearGradient id={`set${path.id}`} x1="0" y1="0" x2="0" y2="1">
										<Stop offset={0.1} stopColor="#070B1C" stopOpacity={0.05} />
										<Stop offset={0.62} stopColor="#070B1C" stopOpacity={0.86} />
									</LinearGradient>
								</Defs>
								<Rect width="100%" height="100%" fill={`url(#set${path.id})`} />
							</Svg>
							<View style={styles.setWords}>
								<Text style={styles.setName}>{path.name}</Text>
								<Text style={styles.setPromise} numberOfLines={3}>
									{path.promise}
								</Text>
								<PressableScale
									disabled={picks.length === 0 || !!busy}
									onPress={() => add(path.id, picks)}
									style={[styles.setButton, { backgroundColor: picks.length ? theme.primary : "#FFFFFF33" }]}
									accessibilityRole="button"
									accessibilityLabel={picks.length ? `Add ${path.name}: ${picks.map((p) => p.preset.name).join(", ")}` : `${path.name} already added`}
								>
									{busy === path.id ? (
										<ActivityIndicator color={readableOn(theme.primary)} />
									) : (
										<Text style={{ fontSize: 14, fontWeight: "700", color: picks.length ? readableOn(theme.primary) : "#FFFFFF" }}>
											{picks.length ? `Add ${picks.length} habits` : "All added"}
										</Text>
									)}
								</PressableScale>
							</View>
						</View>
					);
				})}
			</ScrollView>

			<Text style={[styles.h, { color: theme.text }]}>One at a time</Text>
			{PRESET_GROUPS.map((group) => {
				const on = open === group.id;
				const tone = mix(group.color, theme.text, 0.2);
				return (
					<View key={group.id}>
						<Pressable
							onPress={() => setOpen(on ? "" : group.id)}
							style={[styles.group, { borderTopColor: theme.border }]}
							accessibilityRole="button"
							accessibilityState={{ expanded: on }}
						>
							<Ionicons name={group.icon as any} size={21} color={tone} />
							<Text style={[styles.groupName, { color: theme.text }]}>{group.name}</Text>
							<Text style={{ fontSize: 14, color: theme.textSecondary }}>{group.items.length}</Text>
							<Ionicons name={on ? "chevron-up" : "chevron-down"} size={18} color={theme.textSecondary} />
						</Pressable>
						{on &&
							group.items.map((preset) => {
								const added = has(preset.name);
								const pick = { preset, group };
								return (
									<View key={preset.id} style={styles.item}>
										<Pressable style={{ flex: 1, paddingVertical: 10 }} onPress={() => onEdit(pick)} accessibilityRole="button" accessibilityHint="Opens it to change before adding">
											<Text style={[styles.itemName, { color: theme.text }]}>{preset.name}</Text>
											<Text style={[styles.itemWhy, { color: theme.textSecondary }]}>{preset.why}</Text>
											<Text style={[styles.itemWhy, { color: tone }]}>{when(preset)}</Text>
										</Pressable>
										<PressableScale
											onPress={() => add(preset.id, [pick])}
											disabled={added || !!busy}
											style={styles.plus}
											accessibilityRole="button"
											accessibilityLabel={added ? `${preset.name} added` : `Add ${preset.name}`}
										>
											{busy === preset.id ? (
												<ActivityIndicator color={tone} />
											) : (
												<Ionicons name={added ? "checkmark-circle" : "add-circle-outline"} size={30} color={added ? theme.textMuted : tone} />
											)}
										</PressableScale>
									</View>
								);
							})}
					</View>
				);
			})}
		</Sheet>
	);
}

const styles = StyleSheet.create({
	blank: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
	blankText: { fontSize: 16, fontWeight: "700" },
	h: { fontSize: 17, fontWeight: "700", marginTop: 18, marginBottom: 12 },
	set: { width: 208, height: 252, borderRadius: 24, overflow: "hidden" },
	setArt: { position: "absolute", width: 208, height: 252 },
	setWords: { flex: 1, justifyContent: "flex-end", padding: 14 },
	setName: { fontSize: 19, fontWeight: "700", color: "#FFFFFF" },
	setPromise: { fontSize: 14, lineHeight: 19, color: "#FFFFFF", opacity: 0.9, marginTop: 3, marginBottom: 12 },
	setButton: { height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
	group: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth },
	groupName: { flex: 1, fontSize: 17, fontWeight: "600" },
	item: { flexDirection: "row", alignItems: "center", paddingLeft: 33 },
	itemName: { fontSize: 16, fontWeight: "600" },
	itemWhy: { fontSize: 14, lineHeight: 20, marginTop: 1 },
	plus: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
});
