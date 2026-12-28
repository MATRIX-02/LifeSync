import { PressableScale } from "@/src/components/PressableScale";
import type { CharacterId } from "@/src/constants/characters";
import { useColors } from "@/src/context/themeContext";
import { JOURNEY_DAYS } from "@/src/services/game/quests";
import type { StageId } from "@/src/services/game/xp";
import { labelOn } from "@/src/utils/color";
import React from "react";
import { Text } from "react-native";
import { nextMark, placeOf } from "./climb";

export interface Climb {
	days: number;
	/** The day behind each flower, in order. */
	dates: number[];
	today: number;
	started: boolean;
	canStart: boolean;
	/** Nothing done yet today. */
	waiting: boolean;
	/** Climbs finished before this one. */
	before: number;
	character: CharacterId;
	stage: StageId;
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function whereYouAre({ days, started, waiting, before }: Climb) {
	if (!started) return { title: "A habit takes 66 days", text: "Every day with a habit or a workout done opens a flower and takes you one step up. A missed day never takes one away." };
	if (days >= JOURNEY_DAYS) return { title: "You reached the temple", text: `66 flowers behind you. That's a habit for life.${before ? ` You've climbed it ${count(before + 1, "time")}.` : ""}` };
	const next = nextMark(days)!;
	const left = `${count(next.day - days, "more day")} to ${next.name}.`;
	return {
		title: days ? `${placeOf(days)}, day ${days}` : "At the first stone",
		text: `${left} ${waiting ? "Finish one habit or workout to open today's flower." : "Today's flower is open."}`,
	};
}

export function StartButton({ climb, onPress }: { climb: Climb; onPress: () => void }) {
	const theme = useColors();
	return (
		<PressableScale onPress={onPress} style={{ height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center", marginTop: 14, backgroundColor: theme.primary }} accessibilityRole="button">
			<Text style={{ fontSize: 16, fontWeight: "700", color: labelOn(theme.primary) }}>{climb.started ? "Climb it again" : "Take the first step"}</Text>
		</PressableScale>
	);
}
