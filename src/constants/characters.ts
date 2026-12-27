// The character library. Original art, one file per look and stage
// (assets/characters/<id>-<stage>.webp, transparent, faded at the edges).
import type { StageId } from "@/src/services/game/xp";
import type { ImageSourcePropType } from "react-native";

export type CharacterId = "m01" | "m02" | "m03" | "f01" | "f02" | "f03";

export const DEFAULT_CHARACTER: CharacterId = "m03";

export const CHARACTERS: {
	id: CharacterId;
	/** Read out by screen readers. */
	label: string;
	/** Backdrop behind small portraits. */
	tint: string;
	art: Record<StageId, ImageSourcePropType>;
}[] = [
	{
		id: "m03",
		label: "Messy black hair with orange streaks",
		tint: "#FF9D66",
		art: {
			1: require("@/assets/characters/m03-1.webp"),
			2: require("@/assets/characters/m03-2.webp"),
			3: require("@/assets/characters/m03-3.webp"),
			4: require("@/assets/characters/m03-4.webp"),
		},
	},
	{
		id: "f03",
		label: "Long curly red hair",
		tint: "#FF8D98",
		art: {
			1: require("@/assets/characters/f03-1.webp"),
			2: require("@/assets/characters/f03-2.webp"),
			3: require("@/assets/characters/f03-3.webp"),
			4: require("@/assets/characters/f03-4.webp"),
		},
	},
	{
		id: "m01",
		label: "Dreadlocks and glasses",
		tint: "#FFCF5E",
		art: {
			1: require("@/assets/characters/m01-1.webp"),
			2: require("@/assets/characters/m01-2.webp"),
			3: require("@/assets/characters/m01-3.webp"),
			4: require("@/assets/characters/m01-4.webp"),
		},
	},
	{
		id: "f01",
		label: "Teal hijab",
		tint: "#7FD9C2",
		art: {
			1: require("@/assets/characters/f01-1.webp"),
			2: require("@/assets/characters/f01-2.webp"),
			3: require("@/assets/characters/f01-3.webp"),
			4: require("@/assets/characters/f01-4.webp"),
		},
	},
	{
		id: "m02",
		label: "Undercut and goatee",
		tint: "#9BB8FF",
		art: {
			1: require("@/assets/characters/m02-1.webp"),
			2: require("@/assets/characters/m02-2.webp"),
			3: require("@/assets/characters/m02-3.webp"),
			4: require("@/assets/characters/m02-4.webp"),
		},
	},
	{
		id: "f02",
		label: "Silver bob and freckles",
		tint: "#C2A5FF",
		art: {
			1: require("@/assets/characters/f02-1.webp"),
			2: require("@/assets/characters/f02-2.webp"),
			3: require("@/assets/characters/f02-3.webp"),
			4: require("@/assets/characters/f02-4.webp"),
		},
	},
];

export const characterById = (id?: CharacterId) =>
	CHARACTERS.find((c) => c.id === id) ?? CHARACTERS.find((c) => c.id === DEFAULT_CHARACTER)!;
