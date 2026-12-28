import { petalPath } from "@/src/components/bloom/LotusBloom";
import { Choice, Toggle } from "@/src/components/bloom/settings/parts";
import { LineField, Pick, SheetButton, SheetClose, SheetLabel, SheetPage } from "@/src/components/bloom/sheet";
import { PerDaySection } from "@/src/components/habits/PerDaySection";
import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useColors } from "@/src/context/themeContext";
import { PLACES, placesFor } from "@/src/data/habitPlaces";
import type { Habit, HabitType, TargetType } from "@/src/types";
import type { PerDay } from "@/src/utils/frequency";
import { labelOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

const PICTURE = 216;
const HILL = 26;
const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Planting or changing a habit in Bloom. On top is the painting it will have on the scroll, and it follows the name. */
export function HabitForm(p: {
	visible: boolean;
	habit?: Habit | null;
	saving: boolean;
	onClose: () => void;
	onSave: () => void;
	name: string;
	onName: (v: string) => void;
	color: string;
	colors: string[];
	onColor: (v: string) => void;
	icon?: string;
	icons: string[];
	onIcon: (v: string) => void;
	days: number[] | null;
	onEveryDay: (every: boolean) => void;
	onDay: (day: number) => void;
	perDay: PerDay;
	onPerDay: (v: PerDay) => void;
	type: HabitType;
	onType: (v: HabitType) => void;
	unit: string;
	onUnit: (v: string) => void;
	target: string;
	onTarget: (v: string) => void;
	targetType: TargetType;
	onTargetType: (v: TargetType) => void;
	remind: boolean;
	onRemind: (v: boolean) => void;
	alarm: boolean;
	onAlarm: (v: boolean) => void;
	time: string;
	timeLabel: string;
	onPickTime: () => void;
	/** The phone's own time picker, while it's open. */
	picker: ReactNode;
	soundName: string;
	onPickSound: () => void;
	question: string;
	onQuestion: (v: string) => void;
	description: string;
	onDescription: (v: string) => void;
	notes: string;
	onNotes: (v: string) => void;
}) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const [more, setMore] = useState(false);
	const id = p.habit?.id ?? "new";
	// Asked together with the others, because two habits don't share a painting.
	const place = useMemo(() => {
		if (!p.visible) return null;
		const others = useHabitStore.getState().habits.filter((h) => !h.isArchived);
		const mine = { id, name: p.name, icon: p.icon } as Habit;
		const list = p.habit ? others.map((h) => (h.id === id ? mine : h)) : [...others, mine];
		return placesFor(list).get(id) ?? "meadow";
	}, [p.visible, p.habit, p.name, p.icon, id]);

	const head = (
		<View style={{ height: PICTURE, backgroundColor: "#0B1026" }}>
			{place && (
				<Animated.View key={place} entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)} style={StyleSheet.absoluteFill}>
					<Image source={PLACES[place].day} style={{ width, height: PICTURE }} resizeMode="cover" accessibilityIgnoresInvertColors />
				</Animated.View>
			)}
			<Svg width={width} height={PICTURE} style={StyleSheet.absoluteFill} pointerEvents="none">
				<Defs>
					<LinearGradient id="habitForm" x1="0" y1="0" x2="0" y2="1">
						<Stop offset={0} stopColor="#070B1C" stopOpacity={0.5} />
						<Stop offset={0.35} stopColor="#070B1C" stopOpacity={0.3} />
						<Stop offset={1} stopColor="#070B1C" stopOpacity={0.88} />
					</LinearGradient>
				</Defs>
				<Rect width={width} height={PICTURE} fill="url(#habitForm)" />
				<Path d={`M0 ${PICTURE + 1}V${PICTURE - 8}C${width * 0.22} ${PICTURE - HILL - 4} ${width * 0.45} ${PICTURE - HILL + 2} ${width * 0.62} ${PICTURE - 12}S${width * 0.9} ${PICTURE} ${width} ${PICTURE - 18}V${PICTURE + 1}Z`} fill={theme.background} />
			</Svg>
			<View style={styles.top}>
				<Text style={{ flex: 1, fontSize: 16, fontWeight: "700", color: "#FFFFFF" }} accessibilityRole="header">
					{p.habit ? "Change this habit" : "A new habit"}
				</Text>
				<SheetClose color="#FFFFFF" onPress={p.onClose} />
			</View>
			<View style={styles.nameRow}>
				<TextInput
					value={p.name}
					onChangeText={p.onName}
					placeholder="Name it"
					placeholderTextColor="#FFFFFFB0"
					selectionColor={p.color}
					accessibilityLabel="Name of the habit"
					multiline
					submitBehavior="blurAndSubmit"
					style={[styles.name, { fontSize: p.name.length > 26 ? 21 : p.name.length > 14 ? 25 : 30 }]}
				/>
				<View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: p.color, alignItems: "center", justifyContent: "center" }}>
					<Ionicons name={(p.icon || "checkmark-circle-outline") as any} size={27} color={labelOn(p.color)} />
				</View>
			</View>
		</View>
	);

	const row = { marginHorizontal: -20 };
	return (
		<SheetPage visible={p.visible} onClose={p.onClose} head={head} foot={<SheetButton label={p.saving ? "Saving…" : p.habit ? "Save changes" : "Plant this habit"} color={p.color} busy={p.saving} onPress={p.onSave} />}>
			<SheetLabel first>Its petal</SheetLabel>
			<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={{ paddingHorizontal: 18 }} accessibilityRole="radiogroup">
				{p.colors.map((c, i) => {
					const on = c === p.color;
					return (
						<PressableScale key={c} onPress={() => p.onColor(c)} pressedScale={0.88} style={{ width: 44, height: 58, alignItems: "center", justifyContent: "flex-end" }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`Colour ${i + 1}`}>
							<Svg width={34} height={54} style={{ transform: [{ scale: on ? 1 : 0.7 }], transformOrigin: "50% 100%" }}>
								<Path d={petalPath(17, 54)} fill={c} />
								{on && <Path d="M10.5 33.5L15.5 38.5L24 29" stroke={labelOn(c)} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
							</Svg>
						</PressableScale>
					);
				})}
			</ScrollView>

			<SheetLabel>Its sign</SheetLabel>
			<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={{ paddingHorizontal: 18, gap: 4 }} contentOffset={{ x: Math.max(0, p.icons.indexOf(p.icon ?? "") * 52 - 120), y: 0 }}>
				{p.icons.map((i) => {
					const on = i === p.icon;
					return (
						<PressableScale key={i} onPress={() => p.onIcon(i)} pressedScale={0.9} style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: on ? p.color : "transparent" }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={i.replace(/-outline$/, "").replace(/-/g, " ")}>
							<Ionicons name={i as any} size={25} color={on ? labelOn(p.color) : theme.textSecondary} />
						</PressableScale>
					);
				})}
			</ScrollView>

			<SheetLabel>Which days</SheetLabel>
			<View style={row}>
				<Choice items={[{ key: "all", label: "Every day" }, { key: "some", label: "Some days" }]} value={p.days ? "some" : "all"} onChange={(k) => p.onEveryDay(k === "all")} />
			</View>
			{p.days && (
				<View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
					{DAYS.map((d, i) => {
						const on = p.days!.includes(i);
						return (
							<PressableScale key={i} onPress={() => p.onDay(i)} pressedScale={0.9} style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: on ? p.color : theme.surfaceLight }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAY_NAMES[i]}>
								<Text style={{ fontSize: 16, fontWeight: "700", color: on ? labelOn(p.color) : theme.textSecondary }}>{d}</Text>
							</PressableScale>
						);
					})}
				</View>
			)}

			<SheetLabel>How often on such a day</SheetLabel>
			<View style={{ marginHorizontal: -12, marginTop: -10 }}>
				<PerDaySection value={p.perDay} onChange={p.onPerDay} accent={p.color} activeDayCount={p.days ? p.days.length : 7} fallbackTime={p.time} />
			</View>

			<SheetLabel>What counts as done</SheetLabel>
			<View style={row}>
				<Choice items={[{ key: "yesno", label: "I did it" }, { key: "measurable", label: "An amount" }]} value={p.type} onChange={(k) => p.onType(k as HabitType)} />
			</View>
			{p.type === "measurable" && (
				<>
					<View style={{ flexDirection: "row", gap: 9, marginTop: 6 }}>
						{(["at_least", "at_most", "exactly"] as TargetType[]).map((t) => (
							<Pick key={t} label={{ at_least: "At least", at_most: "At most", exactly: "Exactly" }[t as "at_least"]} on={t === p.targetType} color={p.color} onPress={() => p.onTargetType(t)} />
						))}
					</View>
					<View style={{ flexDirection: "row", gap: 16, marginTop: 6 }}>
						<LineField value={p.target} onChangeText={p.onTarget} placeholder="8" keyboardType="numeric" style={{ width: 90 }} accessibilityLabel="How many" />
						<LineField value={p.unit} onChangeText={p.onUnit} placeholder="glasses, pages, km" style={{ flex: 1 }} accessibilityLabel="Of what" />
					</View>
				</>
			)}

			<SheetLabel>Reminder</SheetLabel>
			<View style={row}>
				<Toggle icon="notifications-outline" label="Remind me" hint={p.remind ? "On" : "No reminder"} value={p.remind} onChange={p.onRemind} />
			</View>
			{p.remind && (
				<>
					{/* With several times a day the times come from above. */}
					{p.perDay.target <= 1 && (
						<Pressable onPress={p.onPickTime} style={styles.time} accessibilityRole="button" accessibilityLabel={`Time, ${p.timeLabel}`}>
							<Text style={{ fontFamily: BLOOM_DISPLAY, fontSize: 34, lineHeight: 42, letterSpacing: -1, color: theme.text }}>{p.timeLabel}</Text>
							<Text style={{ fontSize: 15, fontWeight: "700", color: theme.primary }}>Change</Text>
						</Pressable>
					)}
					{p.picker}
					<View style={row}>
						<Toggle icon="alarm-outline" label="As an alarm" hint="Rings at alarm volume, also on silent" value={p.alarm} onChange={p.onAlarm} />
					</View>
					<Pressable onPress={p.onPickSound} style={styles.time} accessibilityRole="button">
						<Ionicons name="musical-notes-outline" size={23} color={theme.primary} />
						<View style={{ flex: 1 }}>
							<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{p.alarm ? "Alarm sound" : "Sound"}</Text>
							<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }}>{p.soundName}</Text>
						</View>
						<Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
					</Pressable>
				</>
			)}

			<Pressable onPress={() => setMore((m) => !m)} style={[styles.time, { marginTop: 14 }]} accessibilityRole="button" accessibilityState={{ expanded: more }}>
				<Text style={{ flex: 1, fontSize: 16, fontWeight: "700", color: theme.text }}>In your own words</Text>
				<Ionicons name={more ? "chevron-up" : "chevron-down"} size={20} color={theme.textSecondary} />
			</Pressable>
			{more ? (
				<View style={{ gap: 14 }}>
					<Words label="Question the reminder asks" value={p.question} onChange={p.onQuestion} placeholder={`Did you do ${p.name || "it"} today?`} />
					<Words label="Why it matters" value={p.description} onChange={p.onDescription} placeholder="So I sleep better" />
					<Words label="Notes" value={p.notes} onChange={p.onNotes} placeholder="Anything to remember" />
				</View>
			) : (
				<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }}>The question it asks, why it matters, notes</Text>
			)}
		</SheetPage>
	);
}

function Words({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
	const theme = useColors();
	return (
		<View>
			<Text style={{ fontSize: 14, color: theme.textSecondary }}>{label}</Text>
			<LineField value={value} onChangeText={onChange} placeholder={placeholder} multiline accessibilityLabel={label} style={{ fontSize: 17, fontFamily: "BloomSans-Medium" }} />
		</View>
	);
}

const styles = StyleSheet.create({
	top: { position: "absolute", top: 8, left: 22, right: 10, flexDirection: "row", alignItems: "center" },
	nameRow: { position: "absolute", left: 22, right: 22, bottom: HILL + 12, flexDirection: "row", alignItems: "center", gap: 14 },
	name: {
		flex: 1,
		fontFamily: BLOOM_DISPLAY,
		fontSize: 30,
		letterSpacing: -0.9,
		color: "#FFFFFF",
		padding: 0,
		minHeight: 48,
		borderBottomWidth: 1.5,
		borderBottomColor: "#FFFFFF8C",
		textShadowColor: "#070B1CCC",
		textShadowRadius: 8,
	},
	strip: { marginHorizontal: -22 },
	time: { flexDirection: "row", alignItems: "center", gap: 15, minHeight: 56 },
});
