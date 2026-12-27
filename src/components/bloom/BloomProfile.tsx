import { useHabitStore } from "@/src/context/habitStoreDB";
import { Theme, useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { nextStage, STAGES } from "@/src/services/game/xp";
import { mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { FadeOut, XpBar } from "./BloomHero";
import { ART_RATIO, CharacterAvatar } from "./CharacterArt";
import { LotusBloom, petalPath } from "./LotusBloom";

const HERO = 280;
const ART = 262;
const CHART = 132;

/** Profile in Bloom: who you are, how far you've come, what you're good at. */
export function BloomProfile({ name, email }: { name: string; email?: string }) {
	const theme = useColors();
	const s = useMemo(() => createStyles(theme), [theme]);
	const { width } = useWindowDimensions();
	const { level, into, need, stage, stats, art, character, perHabit } = useGameProgress();
	const habits = useHabitStore((st) => st.habits);
	const next = nextStage(level);

	const petals = useMemo(() => {
		const active = habits.filter((h) => !h.isArchived);
		// No habits yet: an open lotus in the character's own colour.
		if (active.length === 0) {
			return [0, 1, 2, 3, 4].map((i) => ({ key: String(i), color: character.tint, progress: 1 }));
		}
		return active.map((h) => {
			const t = perHabit.get(h.id);
			return { key: h.id, color: h.color, progress: t ? Math.min(1, t.done / Math.max(1, t.target)) : 0 };
		});
	}, [habits, perHabit, character]);

	const rows = [
		{ key: "Strength", hint: "Workouts", icon: "barbell", value: stats.strength, color: theme.error },
		{ key: "Discipline", hint: "Habits done", icon: "shield-checkmark", value: stats.discipline, color: theme.success },
		{ key: "Focus", hint: "Days fully finished", icon: "flower", value: stats.focus, color: theme.info },
		{ key: "Wealth", hint: "Days money was tracked", icon: "wallet", value: stats.wealth, color: theme.warning },
	] as const;

	return (
		<View style={s.wrap}>
			<View style={{ height: HERO, marginHorizontal: -16 }}>
				<LotusBloom petals={petals} width={width} height={HERO} length={Math.min(HERO - 6, width * 0.68)} ground={theme.background} />
				<Image
					source={art}
					accessibilityLabel={`Your character, ${stage.name}`}
					style={{
						position: "absolute",
						bottom: 0,
						left: (width - ART * ART_RATIO) / 2,
						width: ART * ART_RATIO,
						height: ART,
					}}
				/>
				<FadeOut color={theme.background} from={0.74} />
			</View>

			<Text style={s.name}>{name}</Text>
			{!!email && <Text style={s.email}>{email}</Text>}

			<View style={s.card}>
				<View style={s.levelLine}>
					<Text style={s.level}>
						Level {level} {stage.name}
					</Text>
					<Text style={s.muted}>
						{need - into} XP to level {level + 1}
					</Text>
				</View>
				<XpBar into={into} need={need} theme={theme} />
				<View style={s.stages}>
					{STAGES.map((st) => {
						const reached = level >= st.from;
						return (
							<View
								key={st.id}
								style={s.stage}
								accessible
								accessibilityLabel={`${st.name}, level ${st.from}${reached ? "" : ", locked"}`}
							>
								<View>
									<CharacterAvatar
										character={character.id}
										stage={st.id}
										size={62}
										radius={17}
										locked={!reached}
										style={st.id === stage.id ? s.current : undefined}
									/>
									{!reached && (
										<View style={s.lock}>
											<Ionicons name="lock-closed" size={18} color="#FFFFFF" />
										</View>
									)}
								</View>
								<Text style={[s.stageName, st.id === stage.id && { color: theme.text }]}>{st.name}</Text>
								<Text style={s.stageLevel}>Level {st.from}</Text>
							</View>
						);
					})}
				</View>
				{next && (
					<Text style={[s.muted, { textAlign: "center", marginTop: 12 }]}>
						New look in {next.from - level} {next.from - level === 1 ? "level" : "levels"}
					</Text>
				)}
			</View>

			<Text style={s.section}>LAST 30 DAYS</Text>
			<View style={[s.card, s.stats]}>
				<StatPetals values={rows} />
				<View style={{ flex: 1 }}>
					{rows.map((r) => (
						<View key={r.key} style={s.statRow} accessible accessibilityLabel={`${r.key} ${r.value} out of 100. ${r.hint}`}>
							<Ionicons name={r.icon} size={17} color={mix(r.color, theme.text, 0.15)} />
							<View style={{ flex: 1 }}>
								<Text style={s.statName}>{r.key}</Text>
								<Text style={s.statHint}>{r.hint}</Text>
							</View>
							<Text style={s.statValue}>{r.value}</Text>
						</View>
					))}
				</View>
			</View>
		</View>
	);
}

/** Four stats as a four-petal flower: the longer the petal, the higher the stat. */
function StatPetals({ values }: { values: readonly { key: string; value: number; color: string }[] }) {
	const c = CHART / 2;
	const long = c - 2;
	return (
		<Svg width={CHART} height={CHART} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
			{values.map((v, i) => {
				// Never quite zero, so an untouched stat still reads as a bud.
				const l = long * (0.16 + 0.84 * (v.value / 100));
				const wide = (n: number) => n * 0.31;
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

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		wrap: { paddingHorizontal: 16, paddingBottom: 24 },
		name: { fontSize: 26, lineHeight: 32, fontWeight: "800", color: theme.text, textAlign: "center", marginTop: 2 },
		email: { fontSize: 14, color: theme.textSecondary, textAlign: "center", marginTop: 2 },
		card: {
			backgroundColor: theme.surface,
			borderRadius: 20,
			padding: 16,
			marginTop: 16,
		},
		levelLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 9 },
		level: { fontSize: 17, fontWeight: "700", color: theme.text },
		muted: { fontSize: 13, color: theme.textSecondary },
		stages: { flexDirection: "row", justifyContent: "space-between", marginTop: 18 },
		stage: { flex: 1, alignItems: "center" },
		current: { borderWidth: 3, borderColor: theme.primary },
		lock: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
		stageName: { fontSize: 12, fontWeight: "600", color: theme.textSecondary, marginTop: 7 },
		stageLevel: { fontSize: 11, color: theme.textSecondary, marginTop: 1 },
		section: {
			fontSize: 12,
			fontWeight: "600",
			letterSpacing: 1,
			color: theme.textMuted,
			marginTop: 24,
			marginBottom: -4,
		},
		stats: { flexDirection: "row", alignItems: "center", gap: 16 },
		statRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 6 },
		statName: { fontSize: 14, fontWeight: "600", color: theme.text },
		statHint: { fontSize: 11, color: theme.textSecondary },
		statValue: { fontSize: 20, fontWeight: "800", color: theme.text, fontVariant: ["tabular-nums"] },
	});
