import { useSittings } from "@/src/context/calmStore";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { dayNumber } from "@/src/services/game/xp";
import { useRouter } from "expo-router";
import React from "react";
import { Doors } from "../open";

/** The way to the pond, from the screens that have a use for it. */
export function CalmDoor() {
	const router = useRouter();
	const { userId } = useGameProgress();
	const today = dayNumber(new Date());
	const minutes = useSittings(userId)
		.filter((s) => dayNumber(s.date) === today)
		.reduce((n, s) => n + s.minutes, 0);
	return (
		<Doors
			items={[
				{
					label: "Meditation",
					icon: "flower-outline",
					hint: minutes ? `${minutes} quiet ${minutes === 1 ? "minute" : "minutes"} today` : "Breathing, body scan, a quiet timer",
					onPress: () => router.navigate("/(tabs)/calm" as any),
				},
			]}
		/>
	);
}
