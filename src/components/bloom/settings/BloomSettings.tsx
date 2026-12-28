import { BackHandler } from "@/src/utils/back";
import FinanceCategorySettings from "@/src/components/finance/FinanceCategorySettings";
import TransactionDetectionSettings from "@/src/components/finance/TransactionDetectionSettings";
import { PressableScale } from "@/src/components/PressableScale";
import { AppUpdatesSheet } from "@/src/components/settings/AppUpdatesSheet";
import { soundLabel } from "@/src/constants/notificationSounds";
import { useSoundPrefsStore } from "@/src/context/soundPrefsStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useTransactionDetectionStore } from "@/src/context/transactionDetectionStore";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useIsFocused } from "@react-navigation/native";
import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { ART_RATIO } from "../CharacterArt";
import { LivingCharacter, useNear } from "../LivingCharacter";
import { World } from "../world/World";
import { AiPage } from "./AiPage";
import { DataPage } from "./DataPage";
import { LookPage } from "./LookPage";
import { ModulesPage } from "./ModulesPage";
import { Line, Page, Toggle, Note, ago } from "./parts";
import { RemindersPage } from "./RemindersPage";
import { SearchPage } from "./SearchPage";
import { MODULES, savedLine, useAllowed, useLookLine, useOnModules, useQueue } from "./status";
import { SettingsPart, SettingsProps } from "./types";

const SCENE_H = 380;
const ART_H = 285;
const LANTERN = 50;
/** The cord the lanterns hang on, from the left. */
const CORD = 20 + LANTERN / 2;
const ROPE = "#B08A5B";

/** The workshop: a cord of lanterns, one for each part of the app you can set. Lit means on. */
export function BloomSettings(p: SettingsProps) {
	const { part, onPart } = p;
	const focused = useIsFocused();
	const [sheet, setSheet] = useState<"categories" | "detection" | "updates" | null>(null);
	const theme = useColors();
	/** Where Back goes: a page found by searching returns to the search. */
	const [query, setQuery] = useState<string | null>(null);
	const back = () => onPart(query !== null && part !== "search" ? "search" : null);
	const open = (next: SettingsPart) => {
		if (part !== "search") setQuery(next === "search" ? "" : null);
		onPart(next);
	};
	const leaveSearch = () => {
		setQuery(null);
		onPart(null);
	};

	useEffect(() => {
		if (!part || !focused) return;
		const sub = BackHandler.addEventListener("hardwareBackPress", () => {
			if (part === "search") leaveSearch();
			else back();
			return true;
		});
		return () => sub.remove();
	});

	const page = () => {
		switch (part) {
			case "look":
				return <LookPage onBack={back} />;
			case "modules":
				return <ModulesPage onBack={back} onModule={p.onModule} />;
			case "reminders":
				return <RemindersPage onBack={back} onSound={p.onSound} />;
			case "money":
				return (
					<Page title="Money" onBack={back}>
						<Line label="Categories" hint="Choose the ones you use, or add your own" icon="pricetags-outline" onPress={() => setSheet("categories")} />
						{Platform.OS === "android" && <DetectionLine onPress={() => setSheet("detection")} />}
						<Toggle label="Let AI read hard bank messages" icon="chatbox-ellipses-outline" value={p.aiSms} onChange={p.onAiSms} />
						<Note>
							Off unless you turn it on. Only messages LifeSync can't read by itself are sent to an outside AI service, with long numbers hidden.
						</Note>
					</Page>
				);
			case "data":
				return <DataPage {...p} onBack={back} />;
			case "ai":
				return <AiPage onBack={back} quota={p.quota} checking={p.checkingQuota} onCheck={p.onCheckQuota} />;
			case "tools":
				return (
					<Page title="Developer tools" onBack={back}>
						{p.tools.map((t) => (
							<Line key={t.label} {...t} />
						))}
					</Page>
				);
			case "search":
				return <SearchPage query={query ?? ""} onQuery={setQuery} onBack={leaveSearch} onOpen={open} tools={p.tools.length > 0} onUpdates={() => setSheet("updates")} />;
			default:
				return <Room {...p} onPart={open} onUpdates={() => setSheet("updates")} />;
		}
	};

	return (
		<>
			{page()}
			<FinanceCategorySettings visible={sheet === "categories"} onClose={() => setSheet(null)} theme={theme} />
			<TransactionDetectionSettings visible={sheet === "detection"} onClose={() => setSheet(null)} theme={theme} />
			<AppUpdatesSheet visible={sheet === "updates"} onClose={() => setSheet(null)} />
		</>
	);
}

function DetectionLine({ onPress }: { onPress: () => void }) {
	const on = useTransactionDetectionStore((s) => s.settings.enabled);
	return (
		<Line
			label="Spot payments"
			hint={on ? "On. Payments from bank SMS and UPI apps wait for your OK" : "Off. Can read payments from bank SMS and UPI apps"}
			icon="flash-outline"
			onPress={onPress}
		/>
	);
}

function Room(p: Omit<SettingsProps, "onPart"> & { onPart: (part: SettingsPart) => void; onUpdates: () => void }) {
	const theme = useColors();
	const look = useLookLine();
	const on = useOnModules();
	const [allowed] = useAllowed();
	const tone = useSoundPrefsStore((s) => s.defaultReminderSound);
	const detecting = useTransactionDetectionStore((s) => s.settings.enabled) && Platform.OS === "android";
	const queue = useQueue();
	const saved = savedLine(queue, p.signedIn);
	const last = ago([p.syncedAt.habits, p.syncedAt.workouts, p.syncedAt.finance].filter(Boolean).sort().pop());

	const rows: { part: SettingsPart; label: string; state: string; icon: string; lit: boolean; paint?: boolean; bad?: boolean }[] = [
		{ part: "look", label: "Look", state: look, icon: "color-palette", lit: true, paint: true },
		{ part: "modules", label: "Your modules", state: on.map((m) => MODULES[m].label).join(", "), icon: MODULES[on[0]]?.icon ?? "apps", lit: true },
		{
			part: "reminders",
			label: "Reminders",
			state: allowed === null ? " " : allowed ? `On, ${tone === "system" ? "your phone's sound" : soundLabel(tone)}` : "Off on this phone",
			icon: allowed === false ? "notifications-off" : "notifications",
			lit: allowed !== false,
		},
		...(on.includes("finance")
			? [{ part: "money" as const, label: "Money", state: detecting ? "Spotting payments for you" : "You add payments yourself", icon: "flash", lit: detecting }]
			: []),
		{
			part: "data",
			label: "Your data",
			state: saved.bad ? saved.text : last ? `Backed up ${last}` : "Saved as you go",
			icon: saved.bad ? "alert" : "cloud-done",
			lit: p.signedIn,
			bad: saved.bad,
		},
	];

	const version = Constants.expoConfig?.version ?? "?";
	return (
		<World
			scene="workshop"
			edge="bench"
			height={SCENE_H}
			title="Settings"
			subtitle={saved.text}
			onBack={p.onBack}
			corner={
				<Pressable onPress={() => p.onPart("search")} hitSlop={10} style={styles.search} accessibilityRole="button" accessibilityLabel="Search settings">
					<Ionicons name="search" size={23} color="#FFFFFF" />
				</Pressable>
			}
			stage={(scroll) => <Stage scroll={scroll} theme={theme} />}
		>
			<View style={{ marginTop: -14 }}>
				{rows.map((r, i) => (
					<PressableScale
						key={r.part}
						onPress={() => p.onPart(r.part)}
						pressedScale={0.98}
						style={styles.row}
						accessibilityRole="button"
						accessibilityLabel={`${r.label}. ${r.state}`}
					>
						<View style={[styles.cord, { bottom: i === rows.length - 1 ? "50%" : 0 }]} />
						<Lantern theme={theme} icon={r.icon} lit={r.lit} bad={r.bad} paint={r.paint} />
						<View style={{ flex: 1 }}>
							<Text style={[styles.name, { color: theme.text }]}>{r.label}</Text>
							<Text style={[styles.state, { color: r.bad ? mix(theme.error, theme.text, 0.25) : theme.textSecondary }]} numberOfLines={2}>
								{r.state}
							</Text>
						</View>
					</PressableScale>
				))}
			</View>

			<View style={{ marginTop: 26 }}>
				<Small label="AI allowance" onPress={() => p.onPart("ai")} theme={theme} />
				<Small label="Check for updates" value={version} onPress={p.onUpdates} theme={theme} />
				{p.tools.length > 0 && <Small label="Developer tools" onPress={() => p.onPart("tools")} theme={theme} />}
				<Text style={[styles.made, { color: theme.textMuted }]}>Made with ❤️ by Mayank</Text>
			</View>
		</World>
	);
}

function Small({ label, value, onPress, theme }: { label: string; value?: string; onPress: () => void; theme: Theme }) {
	return (
		<Pressable onPress={onPress} style={styles.small} accessibilityRole="button">
			<Text style={{ fontSize: 15, fontWeight: "500", color: theme.textSecondary }}>{label}</Text>
			{!!value && <Text style={{ fontSize: 15, color: theme.textMuted, fontVariant: ["tabular-nums"] }}>{value}</Text>}
		</Pressable>
	);
}

/** A paper lantern. Lit when the setting is on; the one for Look is papered in the theme's colours. */
function Lantern({ theme, icon, lit, bad, paint }: { theme: Theme; icon: string; lit: boolean; bad?: boolean; paint?: boolean }) {
	const on = lit || !!bad;
	const color = bad ? theme.warning : lit ? theme.primary : theme.surfaceLight;
	// The flame shows through the middle of the paper.
	const flame = on ? mix(color, "#FFF1CC", 0.72) : color;
	const ink = on ? mix(color, "#000000", 0.62) : theme.textMuted;
	const wood = mix(ROPE, "#000000", theme.mode === "dark" ? 0.25 : 0.5);
	return (
		<View style={{ width: LANTERN, height: 74 }}>
			<Svg width={LANTERN * 2} height={124} viewBox="-25 -25 100 124" style={{ position: "absolute", left: -LANTERN / 2, top: -25 }}>
				<Defs>
					<RadialGradient id={`glow${icon}`} cx="50%" cy="50%" r="50%">
						<Stop offset={0} stopColor={color} stopOpacity={theme.mode === "dark" ? 0.55 : 0.4} />
						<Stop offset={1} stopColor={color} stopOpacity={0} />
					</RadialGradient>
					<RadialGradient id={`paper${icon}`} cx="50%" cy="54%" r="62%">
						<Stop offset={0.1} stopColor={flame} />
						<Stop offset={1} stopColor={color} />
					</RadialGradient>
				</Defs>
				{on && <Circle cx={25} cy={32} r={48} fill={`url(#glow${icon})`} />}
				<Path d="M25 58V64" stroke={wood} strokeWidth={2} />
				<Path d="M21.5 64H28.5L30 74H20Z" fill={on ? color : theme.textMuted} />
				<Path d="M15 10C-1 15 -1 49 15 54H35C51 49 51 15 35 10Z" fill={`url(#paper${icon})`} />
				{paint && (
					<>
						<Path d="M15 10C8 12.2 4.4 19 3.4 25H46.6C45.6 19 42 12.2 35 10Z" fill={theme.primary} />
						<Path d="M3.4 25C2.6 29.5 2.6 34.5 3.4 39H46.6C47.4 34.5 47.4 29.5 46.6 25Z" fill={mix(theme.background, theme.text, 0.1)} />
						<Path d="M3.4 39C4.4 45 8 51.8 15 54H35C42 51.8 45.6 45 46.6 39Z" fill={theme.accent} />
					</>
				)}
				<Path d="M5.5 19Q25 22 44.5 19M3.2 28Q25 31 46.8 28M3.2 37Q25 40 46.8 37M5.5 46Q25 49 44.5 46" stroke={wood} strokeOpacity={0.22} strokeWidth={1.1} fill="none" />
				<Rect x={14} y={6} width={22} height={5} rx={2} fill={wood} />
				<Rect x={14} y={53} width={22} height={5} rx={2} fill={wood} />
			</Svg>
			{!paint && (
				<View style={styles.sign}>
					<Ionicons name={icon as any} size={21} color={ink} />
				</View>
			)}
		</View>
	);
}

function Stage({ scroll, theme }: { scroll: SharedValue<number>; theme: Theme }) {
	const { width } = useWindowDimensions();
	const focused = useIsFocused();
	const near = useNear(scroll, 200);
	const { character, stage } = useGameProgress();
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.value) * 0.2 }] }));
	return (
		<>
			{/* The room takes on the colour of the theme. */}
			<Svg style={StyleSheet.absoluteFill} pointerEvents="none">
				<Defs>
					<LinearGradient id="tint" x1="0" y1="0" x2="0" y2="1">
						<Stop offset={0.3} stopColor={theme.primary} stopOpacity={0} />
						<Stop offset={1} stopColor={theme.primary} stopOpacity={0.38} />
					</LinearGradient>
					<LinearGradient id="rope" x1="0" y1="0" x2="0" y2="1">
						<Stop offset={0} stopColor={ROPE} stopOpacity={0} />
						<Stop offset={0.4} stopColor={ROPE} />
					</LinearGradient>
				</Defs>
				<Rect width="100%" height="100%" fill="url(#tint)" />
			</Svg>
			<Animated.View style={[{ position: "absolute", bottom: 0, left: (width - ART_H * ART_RATIO) * 0.72 }, style]}>
				<LivingCharacter key={`${character.id}-${stage.id}`} character={character.id} stage={stage.id} height={ART_H} active={focused && near} stands touchable label={`Your character, ${stage.name}`} />
			</Animated.View>
		</>
	);
}

const styles = StyleSheet.create({
	search: { width: 40, height: 36, alignItems: "center", justifyContent: "center" },
	row: { flexDirection: "row", alignItems: "center", gap: 18, minHeight: 92, paddingHorizontal: 20 },
	cord: { position: "absolute", left: CORD - 1, top: 0, width: 2, backgroundColor: ROPE },
	sign: { position: "absolute", top: 10, height: 44, left: 0, right: 0, alignItems: "center", justifyContent: "center" },
	name: { fontSize: 18, fontWeight: "700" },
	state: { fontSize: 15, lineHeight: 21, marginTop: 1 },
	small: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, paddingHorizontal: 20 },
	made: { fontSize: 14, paddingHorizontal: 20, marginTop: 12 },
});
