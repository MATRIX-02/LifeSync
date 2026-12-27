import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { Theme, useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useRef } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
	FadeInDown,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withSequence,
	withSpring,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useLeagueStore } from "@/src/context/leagueStore";
import { TIERS } from "@/src/services/leagueService";
import { useRouter } from "expo-router";
import { ART_RATIO } from "./CharacterArt";
import { LeagueCrest } from "./LeagueCrest";
import { LotusBloom, Petal } from "./LotusBloom";

const HEIGHT = 268;
const ART_HEIGHT = 246;
const SPRING = { damping: 14, stiffness: 220, mass: 1, reduceMotion: ReduceMotion.System };

/** Fades artwork into whatever colour is behind it. */
export function FadeOut({ color, from = 0.7 }: { color: string; from?: number }) {
	const id = `fade${color.replace("#", "")}`;
	return (
		<Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
			<Defs>
				<LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
					<Stop offset={from} stopColor={color} stopOpacity={0} />
					<Stop offset={0.98} stopColor={color} stopOpacity={1} />
				</LinearGradient>
			</Defs>
			<Rect width="100%" height="100%" fill={`url(#${id})`} />
		</Svg>
	);
}

/** XP inside the current level. */
export function XpBar({ into, need, theme }: { into: number; need: number; theme: Theme }) {
	const ratio = Math.min(1, into / need);
	const scale = useSharedValue(ratio);
	useEffect(() => {
		scale.value = withSpring(ratio, { damping: 40, stiffness: 260, mass: 1, reduceMotion: ReduceMotion.System });
	}, [ratio, scale]);
	const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.001, scale.value) }] }));
	return (
		<View style={{ height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: theme.surfaceLight }}>
			<Animated.View
				style={[
					{ flex: 1, borderRadius: 5, backgroundColor: theme.primary, transformOrigin: "0% 50%" },
					fill,
				]}
			/>
		</View>
	);
}

/** Top of Daily Rituals: the character, with today's habits blooming behind. */
export function BloomHero({ petals, onPress }: { petals: Petal[]; onPress: () => void }) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const { level, into, need, stage, streak, todayXp, art, character } = useGameProgress();
	const s = useMemo(() => createStyles(theme), [theme]);

	// The character reacts when a petal opens.
	const open = petals.reduce((n, p) => n + p.progress, 0);
	const previous = useRef(open);
	const pop = useSharedValue(1);
	useEffect(() => {
		if (open > previous.current) {
			pop.value = withSequence(withSpring(1.035, { ...SPRING, stiffness: 500 }), withSpring(1, SPRING));
		}
		previous.current = open;
	}, [open, pop]);
	const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

	const left = need - into;
	const finished = petals.filter((p) => p.progress >= 1).length;

	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={`Level ${level} ${stage.name}. ${left} XP to level ${level + 1}. ${finished} of ${petals.length} habits done today. Opens your profile.`}
		>
			<View style={{ height: HEIGHT, marginHorizontal: -16 }}>
				<LotusBloom
					petals={petals}
					width={width}
					height={HEIGHT}
					length={Math.min(HEIGHT - 6, width * 0.68)}
					ground={theme.background}
				/>
				<Animated.View
					style={[s.art, { left: (width - ART_HEIGHT * ART_RATIO) / 2 }, popStyle]}
					pointerEvents="none"
				>
					{/* Keyed so a new stage or look makes an entrance. */}
					<Animated.View
						key={`${character.id}-${stage.id}`}
						entering={FadeInDown.duration(420).reduceMotion(ReduceMotion.System)}
					>
						<Image source={art} style={{ width: ART_HEIGHT * ART_RATIO, height: ART_HEIGHT }} />
					</Animated.View>
				</Animated.View>
				<FadeOut color={theme.background} from={0.74} />
				<View style={s.pills} pointerEvents="box-none">
					<View style={s.side}>
						{streak > 0 && (
							<View style={s.pill}>
								<Ionicons name="flame" size={16} color={theme.warning} />
								<Text style={s.pillText}>{streak === 1 ? "1 day" : `${streak} days`}</Text>
							</View>
						)}
						{todayXp > 0 && (
							<View style={s.pill}>
								<Text style={s.pillText}>+{todayXp} XP</Text>
							</View>
						)}
					</View>
					<LeaguePill s={s} />
				</View>
			</View>

			<View style={s.levelRow}>
				<Text style={s.level}>{level}</Text>
				<View style={{ flex: 1 }}>
					<View style={s.levelText}>
						<Text style={s.stage}>{stage.name}</Text>
						<Text style={s.toNext}>
							{left} XP to level {level + 1}
						</Text>
					</View>
					<XpBar into={into} need={need} theme={theme} />
				</View>
			</View>
		</Pressable>
	);
}

/** Where you stand this week, or the way in. Hidden until leagues are on. */
function LeaguePill({ s }: { s: ReturnType<typeof createStyles> }) {
	const router = useRouter();
	const { status, table } = useLeagueStore();
	if (status !== "in" && status !== "out") return null;
	const me = table?.members.find((m) => m.me);
	return (
		<Pressable
			style={s.pill}
			hitSlop={10}
			onPress={() => router.push("/(tabs)/league" as any)}
			accessibilityRole="button"
			accessibilityLabel={me ? `${TIERS[table!.tier]} league, place ${me.place} of ${table!.members.length}` : "Join the weekly league"}
		>
			<LeagueCrest tier={table?.tier ?? 0} size={24} />
			<Text style={s.pillText}>{me ? `#${me.place}` : "League"}</Text>
		</Pressable>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		art: { position: "absolute", bottom: 0, transformOrigin: "50% 100%" },
		pills: {
			position: "absolute",
			top: 8,
			left: 16,
			right: 16,
			flexDirection: "row",
			justifyContent: "space-between",
		},
		side: { gap: 6, alignItems: "flex-start" },
		pill: {
			flexDirection: "row",
			alignItems: "center",
			gap: 4,
			height: 30,
			paddingHorizontal: 10,
			borderRadius: 12,
			backgroundColor: theme.surface,
			borderWidth: StyleSheet.hairlineWidth,
			borderColor: theme.border,
		},
		pillText: { fontSize: 13, fontWeight: "700", color: theme.text, fontVariant: ["tabular-nums"] },
		levelRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
		level: {
			fontFamily: BLOOM_DISPLAY,
			fontSize: 54,
			lineHeight: 58,
			letterSpacing: -2.5,
			color: theme.text,
			includeFontPadding: false,
		},
		levelText: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 },
		stage: { fontSize: 15, fontWeight: "700", color: theme.text },
		toNext: { fontSize: 13, color: theme.textSecondary, fontVariant: ["tabular-nums"] },
	});
