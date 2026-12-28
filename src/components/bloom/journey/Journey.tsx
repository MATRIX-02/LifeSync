import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useGameStore } from "@/src/context/gameStore";
import { useColors } from "@/src/context/themeContext";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { JOURNEY_DAYS, journeyDays } from "@/src/services/game/quests";
import { dayNumber } from "@/src/services/game/xp";
import React, { useMemo, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { RISE, SPOTS } from "./climb";
import { ClimbMap } from "./ClimbMap";
import { ClimbPage } from "./ClimbPage";
import { Climb, StartButton, whereYouAre } from "./status";

const BAND = 330;
const HILL = 44;

/** The 66 days as a climb. Shows the stretch you're on; a tap opens the whole mountain. */
export function Journey() {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const { userId, player, activeDays, character, stage } = useGameProgress();
	const startJourney = useGameStore((s) => s.startJourney);
	const [open, setOpen] = useState(false);
	const today = dayNumber(new Date());
	const start = player?.journeyStart;
	const before = player?.journeys ?? 0;

	const climb: Climb = useMemo(() => {
		const days = journeyDays(activeDays, start, today);
		const started = start !== undefined;
		return {
			days,
			dates: started ? [...activeDays].filter((d) => d >= start && d <= today).sort((a, b) => a - b).slice(0, JOURNEY_DAYS) : [],
			today,
			started,
			canStart: !started || days >= JOURNEY_DAYS,
			// A new climb begins tomorrow when the last one ended today.
			waiting: started && start <= today && !activeDays.has(today),
			before,
			character: character.id,
			stage: stage.id,
		};
	}, [activeDays, before, character.id, stage.id, start, today]);

	const begin = () => startJourney(userId, climb.started ? today + 1 : today, climb.started);
	const words = whereYouAre(climb);
	const total = RISE * width;
	const from = Math.max(0, Math.min(total - BAND, SPOTS[climb.days].y * width - BAND * 0.56));

	return (
		<View>
			<PressableScale onPress={() => setOpen(true)} pressedScale={0.985} accessibilityRole="button" accessibilityLabel={`${words.title}. ${words.text}`} accessibilityHint="Opens the whole climb">
				<View style={{ height: BAND, overflow: "hidden", backgroundColor: "#0A1036" }}>
					<ClimbMap width={width} days={climb.days} character={climb.character} stage={climb.stage} from={from} height={BAND} />
					<Svg width={width} height={HILL} style={{ position: "absolute", top: -1 }} pointerEvents="none">
						<Path d={`M0 0V20C${width * 0.22} 42 ${width * 0.4} 34 ${width * 0.6} 18S${width * 0.88} 6 ${width} 22V0Z`} fill={theme.background} />
					</Svg>
					<Svg width={width} height={HILL} style={{ position: "absolute", bottom: -1 }} pointerEvents="none">
						<Path d={`M0 ${HILL}V26C${width * 0.2} 2 ${width * 0.42} 8 ${width * 0.6} 24S${width * 0.9} 42 ${width} 20V${HILL}Z`} fill={theme.background} />
					</Svg>
				</View>
			</PressableScale>
			<View style={{ paddingHorizontal: 20, marginTop: 6, marginBottom: 14 }}>
				<Text style={{ fontFamily: BLOOM_DISPLAY, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: theme.text }}>{words.title}</Text>
				<Text style={{ fontSize: 15, lineHeight: 22, color: theme.textSecondary, marginTop: 3 }}>{words.text}</Text>
				{climb.canStart && <StartButton climb={climb} onPress={begin} />}
			</View>
			{open && <ClimbPage climb={climb} onStart={begin} onClose={() => setOpen(false)} />}
		</View>
	);
}
