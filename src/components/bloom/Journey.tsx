import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useGameStore } from "@/src/context/gameStore";
import { Theme } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { JOURNEY_DAYS, journeyDays } from "@/src/services/game/quests";
import { dayNumber } from "@/src/services/game/xp";
import { mix, readableOn } from "@/src/utils/color";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { petalPath } from "./LotusBloom";

const SIZE = 300;
const C = SIZE / 2;
/** 6 + 12 + 20 + 28 = 66 petals, filled from the middle out. */
const RINGS = [
	{ n: 6, from: 34, long: 30, wide: 11 },
	{ n: 12, from: 58, long: 32, wide: 10.5 },
	{ n: 20, from: 85, long: 32, wide: 10 },
	{ n: 28, from: 112, long: 34, wide: 10 },
];

const PETALS = (() => {
	const out: { d: string; angle: number; x: number; y: number; ring: number }[] = [];
	RINGS.forEach((r, ring) => {
		for (let i = 0; i < r.n; i++) {
			out.push({ d: petalPath(r.wide, r.long), angle: (360 * i) / r.n + ring * 9, x: C - r.wide, y: C - r.from - r.long + 8, ring });
		}
	});
	return out;
})();

/** One flower, 66 petals: one for every good day. Missed days don't undo it. */
export function Journey({ theme }: { theme: Theme }) {
	const { userId, player, activeDays } = useGameProgress();
	const startJourney = useGameStore((s) => s.startJourney);
	const today = dayNumber(new Date());
	const start = player?.journeyStart;
	const days = journeyDays(activeDays, start, today);
	const finished = days >= JOURNEY_DAYS;
	const started = start !== undefined;

	const flower = useMemo(
		() => (
			<Svg width={SIZE} height={SIZE}>
				{PETALS.map((p, i) => {
					const on = i < days;
					const color = mix(theme.primary, theme.accent, p.ring / 3);
					return (
						<G key={i} rotation={p.angle} originX={C} originY={C}>
							<Path
								d={p.d}
								transform={`translate(${p.x} ${p.y})`}
								fill={on ? color : theme.surfaceLight}
								stroke={on ? mix(color, "#0A0F22", 0.45) : mix(theme.border, theme.background, 0.3)}
								strokeWidth={1.2}
							/>
						</G>
					);
				})}
			</Svg>
		),
		[days, theme],
	);

	return (
		<View style={{ alignItems: "center", paddingHorizontal: 20 }}>
			<View
				style={{ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}
				accessible
				accessibilityLabel={started ? `${days} of ${JOURNEY_DAYS} days` : `${JOURNEY_DAYS} day journey, not started`}
			>
				<View style={StyleSheet.absoluteFill}>{flower}</View>
				<Text style={{ fontFamily: BLOOM_DISPLAY, fontSize: 26, lineHeight: 30, letterSpacing: -0.8, color: theme.text }}>{started ? days : JOURNEY_DAYS}</Text>
			</View>
			<Text style={{ fontSize: 15, lineHeight: 22, color: theme.textSecondary, textAlign: "center", marginTop: 10, maxWidth: 320 }}>
				{finished
					? "All 66 petals. That's a habit for life."
					: started
						? `${JOURNEY_DAYS - days} petals left. Any day with a habit or a workout done adds one, and a missed day never takes one away.`
						: "It takes about 66 days for something new to feel automatic. Every day with a habit or a workout done opens a petal."}
			</Text>
			{(!started || finished) && (
				<PressableScale
					onPress={() => startJourney(userId, finished ? today + 1 : today, finished)}
					style={{ height: 50, paddingHorizontal: 26, borderRadius: 17, justifyContent: "center", marginTop: 16, backgroundColor: theme.primary }}
					accessibilityRole="button"
				>
					<Text style={{ fontSize: 16, fontWeight: "700", color: readableOn(theme.primary) }}>{finished ? "Begin another" : "Begin the 66 days"}</Text>
				</PressableScale>
			)}
			{!!player?.journeys && (
				<Text style={{ fontSize: 14, color: theme.textSecondary, marginTop: 10 }}>
					{player.journeys} finished before this one
				</Text>
			)}
		</View>
	);
}
