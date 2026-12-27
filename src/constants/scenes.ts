// The lotus valley: one place, seen from a different spot in each module.
// Every scene is original art made for this app.
import { useEffect, useState } from "react";
import { AppState } from "react-native";

export const SCENES = {
	dawn: require("@/assets/scenes/dawn.webp"),
	day: require("@/assets/scenes/day.webp"),
	dusk: require("@/assets/scenes/dusk.webp"),
	night: require("@/assets/scenes/night.webp"),
	hall: require("@/assets/scenes/hall.webp"),
	pond: require("@/assets/scenes/pond.webp"),
	summit: require("@/assets/scenes/summit.webp"),
	kitchen: require("@/assets/scenes/kitchen.webp"),
	spring: require("@/assets/scenes/spring.webp"),
	grove: require("@/assets/scenes/grove.webp"),
	workshop: require("@/assets/scenes/workshop.webp"),
	bamboo: require("@/assets/scenes/bamboo.webp"),
} as const;

export type SceneId = keyof typeof SCENES;
export type DayPart = "dawn" | "day" | "dusk" | "night";

export const dayPart = (hour: number): DayPart =>
	hour >= 5 && hour < 11 ? "dawn" : hour >= 11 && hour < 17 ? "day" : hour >= 17 && hour < 20 ? "dusk" : "night";

/** The light outside right now. Checked again whenever the app comes back. */
export function useDayPart() {
	const [part, setPart] = useState(() => dayPart(new Date().getHours()));
	useEffect(() => {
		const check = () => setPart(dayPart(new Date().getHours()));
		const timer = setInterval(check, 5 * 60 * 1000);
		const sub = AppState.addEventListener("change", (s) => s === "active" && check());
		return () => {
			clearInterval(timer);
			sub.remove();
		};
	}, []);
	return part;
}
