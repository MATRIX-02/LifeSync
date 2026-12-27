import { CalmDoor } from "./calm/CalmDoor";
import { PressableScale } from "@/src/components/PressableScale";
import type { CharacterId } from "@/src/constants/characters";
import { useTheme } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { nextStage, StageId, STAGES } from "@/src/services/game/xp";
import { mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Switch, Text, useWindowDimensions, View } from "react-native";
import Animated, { SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";
import { XpBar } from "./BloomHero";
import { ART_RATIO, CharacterAvatar } from "./CharacterArt";
import { CharacterSheet } from "./DesignChooser";
import { Journey } from "./Journey";
import { LeagueCard } from "./LeagueCard";
import { LivingCharacter, useNear } from "./LivingCharacter";
import { petalPath } from "./LotusBloom";
import { Head } from "./train/BloomTrain";
import { World } from "./world/World";
import { XpGuide } from "./XpGuide";

const SCENE_H = 440;
const ART_H = 340;
const CHART = 140;

interface Props {
	name: string;
	/** Shows the admin panel row. */
	admin: boolean;
	onEdit: () => void;
	onBody: () => void;
	onSignOut: () => void;
}

/** You, on the summit: how far you've come, what's next, and everything about the account. */
export function BloomYou({ name, admin, onEdit, onBody, onSignOut }: Props) {
	const { theme, isDark, toggleTheme } = useTheme();
	const router = useRouter();
	const { level, into, need, stage, stats, character, streak, shields } = useGameProgress();
	const next = nextStage(level);
	const [guide, setGuide] = useState(false);
	const [picking, setPicking] = useState(false);

	const values = [
		{ key: "Strength", hint: "Workouts", value: stats.strength, color: theme.error },
		{ key: "Discipline", hint: "Habits done", value: stats.discipline, color: theme.success },
		{ key: "Focus", hint: "Days fully finished", value: stats.focus, color: theme.info },
		{ key: "Wealth", hint: "Days money was noted", value: stats.wealth, color: theme.warning },
	];

	const rows: [string, string, () => void][] = [
		["Body and goals", "body-outline", onBody],
		["Edit profile", "person-outline", onEdit],
		["Change character", "sparkles-outline", () => setPicking(true)],
		["Subscription", "diamond-outline", () => router.push("/subscription")],
		["Settings", "settings-outline", () => router.push("/(tabs)/two?from=profile" as any)],
		...(admin ? ([["Admin panel", "shield-checkmark-outline", () => router.push("/admin")]] as [string, string, () => void][]) : []),
	];

	return (
		<>
			<World
				scene="summit"
				edge="bank"
				height={SCENE_H}
				title={name}
				subtitle={`Level ${level} ${stage.name}${streak > 0 ? `, ${streak} ${streak === 1 ? "day" : "days"} in a row` : ""}${shields ? `, ${shields} ${shields === 1 ? "shield" : "shields"}` : ""}`}
				stage={(scroll) => <Hero scroll={scroll} character={character.id} stage={stage.id} label={`Your character, ${stage.name}`} />}
			>
				<View style={{ paddingHorizontal: 20 }}>
					<XpBar into={into} need={need} theme={theme} />
					<View style={styles.facts}>
						<Text style={[styles.small, { color: theme.textSecondary }]}>
							{need - into} XP to level {level + 1}
						</Text>
						<Text onPress={() => setGuide(true)} accessibilityRole="button" style={[styles.small, { color: theme.primary, fontWeight: "600" }]}>
							How XP works
						</Text>
					</View>
				</View>

				<Head text={next ? `New look in ${next.from - level} ${next.from - level === 1 ? "level" : "levels"}` : "Every look unlocked"} />
				<View style={styles.climb}>
					<View style={[styles.rope, { backgroundColor: theme.surfaceLight }]} />
					<View style={[styles.rope, { backgroundColor: theme.primary, right: undefined, width: `${Math.min(76, (76 * (stage.id - 1 + (next ? (level - stage.from) / (next.from - stage.from) : 0))) / 3)}%` }]} />
					{STAGES.map((st) => {
						const reached = level >= st.from;
						const here = st.id === stage.id;
						return (
							<View key={st.id} style={styles.stop} accessible accessibilityLabel={`${st.name}, level ${st.from}${reached ? "" : ", locked"}`}>
								<View style={styles.face}>
								<CharacterAvatar
									character={character.id}
									stage={st.id}
									size={here ? 74 : 60}
									radius={here ? 37 : 30}
									locked={!reached}
									style={{ borderWidth: 3, borderColor: here ? theme.primary : reached ? mix(theme.primary, theme.background, 0.5) : theme.surfaceLight }}
								/>
								{!reached && (
									<View style={styles.lock}>
										<Ionicons name="lock-closed" size={19} color="#FFFFFF" />
									</View>
								)}
								</View>
								<Text style={[styles.stopName, { color: here ? theme.text : theme.textSecondary }]}>{st.name}</Text>
								<Text style={[styles.small, { color: theme.textSecondary }]}>{st.from}</Text>
							</View>
						);
					})}
				</View>

				<Head text="66 days" />
				<Journey theme={theme} />

				<View style={{ paddingHorizontal: 20 }}>
					<LeagueCard />
				</View>

				<Head text="Your last 30 days" />
				<View style={styles.stats}>
					<StatPetals values={values} />
					<View style={{ flex: 1 }}>
						{values.map((v) => (
							<View key={v.key} style={styles.stat} accessible accessibilityLabel={`${v.key} ${v.value} out of 100. ${v.hint}`}>
								<View style={{ flex: 1 }}>
									<Text style={{ fontSize: 16, fontWeight: "700", color: mix(v.color, theme.text, 0.35) }}>{v.key}</Text>
									<Text style={[styles.small, { color: theme.textSecondary }]}>{v.hint}</Text>
								</View>
								<Text style={{ fontSize: 22, fontWeight: "800", color: theme.text, fontVariant: ["tabular-nums"] }}>{v.value}</Text>
							</View>
						))}
					</View>
				</View>

				<Head text="Quiet time" />
				<CalmDoor />

				<Head text="Account" />
				{rows.map(([label, icon, run]) => (
					<PressableScale key={label} onPress={run} pressedScale={0.98} style={styles.row} accessibilityRole="button">
						<Ionicons name={icon as any} size={23} color={theme.primary} />
						<Text style={[styles.rowText, { color: theme.text }]}>{label}</Text>
						<Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
					</PressableScale>
				))}
				<View style={styles.row}>
					<Ionicons name={isDark ? "moon-outline" : "sunny-outline"} size={23} color={theme.primary} />
					<Text style={[styles.rowText, { color: theme.text }]}>Dark mode</Text>
					<Switch value={isDark} onValueChange={toggleTheme} trackColor={{ true: theme.primary, false: theme.border }} thumbColor="#FFFFFF" accessibilityLabel="Dark mode" />
				</View>
				<PressableScale onPress={onSignOut} pressedScale={0.98} style={styles.row} accessibilityRole="button">
					<Ionicons name="log-out-outline" size={23} color={theme.error} />
					<Text style={[styles.rowText, { color: theme.error }]}>Sign out</Text>
				</PressableScale>
			</World>
			<XpGuide visible={guide} onClose={() => setGuide(false)} />
			{picking && <CharacterSheet onClose={() => setPicking(false)} />}
		</>
	);
}

function Hero({ scroll, character, stage, label }: { scroll: SharedValue<number>; character: CharacterId; stage: StageId; label: string }) {
	const { width } = useWindowDimensions();
	const focused = useIsFocused();
	const near = useNear(scroll, 230);
	const style = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.value) * 0.2 }] }));
	return (
		<Animated.View style={[{ position: "absolute", bottom: 0, left: (width - ART_H * ART_RATIO) / 2 }, style]}>
			<LivingCharacter key={`${character}-${stage}`} character={character} stage={stage} height={ART_H} active={focused && near} stands touchable label={label} />
		</Animated.View>
	);
}

/** Four stats as a four-petal flower: the longer the petal, the higher the stat. */
function StatPetals({ values }: { values: { key: string; value: number; color: string }[] }) {
	const c = CHART / 2;
	const long = c - 2;
	const wide = (n: number) => n * 0.31;
	return (
		<Svg width={CHART} height={CHART} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
			{values.map((v, i) => {
				// Never quite zero, so an untouched stat still reads as a bud.
				const l = long * (0.16 + 0.84 * (v.value / 100));
				return (
					<G key={v.key} rotation={i * 90 + 45} origin={`${c}, ${c}`}>
						<Path d={petalPath(wide(long), long)} x={c - wide(long)} y={c - long} fill={v.color} fillOpacity={0.15} />
						<Path d={petalPath(wide(l), l)} x={c - wide(l)} y={c - l} fill={v.color} />
					</G>
				);
			})}
		</Svg>
	);
}

const styles = StyleSheet.create({
	facts: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
	small: { fontSize: 14, lineHeight: 20, fontVariant: ["tabular-nums"] },
	climb: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 12, marginTop: 6 },
	rope: { position: "absolute", top: 38, left: "12%", right: "12%", height: 5, borderRadius: 3 },
	stop: { flex: 1, alignItems: "center" },
	face: { height: 80, justifyContent: "center" },
	lock: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
	stopName: { fontSize: 14, fontWeight: "600", marginTop: 7 },
	stats: { flexDirection: "row", alignItems: "center", gap: 18, paddingHorizontal: 20 },
	stat: { flexDirection: "row", alignItems: "center", paddingVertical: 5 },
	row: { flexDirection: "row", alignItems: "center", gap: 15, minHeight: 54, paddingHorizontal: 20 },
	rowText: { flex: 1, fontSize: 16, fontWeight: "600" },
});
