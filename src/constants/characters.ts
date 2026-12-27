// The character library. Original art, one file per look and stage
// (assets/characters/<id>-<stage>.webp, transparent, faded at the edges).
import type { StageId } from "@/src/services/game/xp";
import type { ImageSourcePropType } from "react-native";

export type CharacterId = "m01" | "m02" | "m03" | "f01" | "f02" | "f03" | "f04" | "m06" | "f06" | "m04" | "f05" | "m05" | "me01";

export const DEFAULT_CHARACTER: CharacterId = "m03";

export const CHARACTERS: {
	id: CharacterId;
	/** Read out by screen readers. */
	label: string;
	/** Backdrop behind small portraits. */
	tint: string;
	art: Record<StageId, ImageSourcePropType>;
	/** A personal character: only this account is offered it, and starts with it. */
	owner?: string;
}[] = [
	{
		id: "me01",
		label: "You: short black hair, beard and clear glasses",
		tint: "#8EC5D6",
		owner: "mayanksingh122001@gmail.com",
		art: {
			1: require("@/assets/characters/me01-1.webp"),
			2: require("@/assets/characters/me01-2.webp"),
			3: require("@/assets/characters/me01-3.webp"),
			4: require("@/assets/characters/me01-4.webp"),
		},
	},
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
	{
		id: "f04",
		label: "Dark green hair with a braid",
		tint: "#8FD98A",
		art: {
			1: require("@/assets/characters/f04-1.webp"),
			2: require("@/assets/characters/f04-2.webp"),
			3: require("@/assets/characters/f04-3.webp"),
			4: require("@/assets/characters/f04-4.webp"),
		},
	},
	{
		id: "m06",
		label: "Blonde ponytail and headphones",
		tint: "#7CC7F2",
		art: {
			1: require("@/assets/characters/m06-1.webp"),
			2: require("@/assets/characters/m06-2.webp"),
			3: require("@/assets/characters/m06-3.webp"),
			4: require("@/assets/characters/m06-4.webp"),
		},
	},
	{
		id: "f06",
		label: "Afro puffs and freckles",
		tint: "#FFB347",
		art: {
			1: require("@/assets/characters/f06-1.webp"),
			2: require("@/assets/characters/f06-2.webp"),
			3: require("@/assets/characters/f06-3.webp"),
			4: require("@/assets/characters/f06-4.webp"),
		},
	},
	{
		id: "m04",
		label: "Turban and full beard",
		tint: "#E8B27A",
		art: {
			1: require("@/assets/characters/m04-1.webp"),
			2: require("@/assets/characters/m04-2.webp"),
			3: require("@/assets/characters/m04-3.webp"),
			4: require("@/assets/characters/m04-4.webp"),
		},
	},
	{
		id: "f05",
		label: "Long straight dark hair",
		tint: "#F29BC4",
		art: {
			1: require("@/assets/characters/f05-1.webp"),
			2: require("@/assets/characters/f05-2.webp"),
			3: require("@/assets/characters/f05-3.webp"),
			4: require("@/assets/characters/f05-4.webp"),
		},
	},
	{
		id: "m05",
		label: "Shaved head and beard",
		tint: "#A9C1D9",
		art: {
			1: require("@/assets/characters/m05-1.webp"),
			2: require("@/assets/characters/m05-2.webp"),
			3: require("@/assets/characters/m05-3.webp"),
			4: require("@/assets/characters/m05-4.webp"),
		},
	},
];

export const characterById = (id?: CharacterId) =>
	CHARACTERS.find((c) => c.id === id) ?? CHARACTERS.find((c) => c.id === DEFAULT_CHARACTER)!;

const owns = (owner?: string, email?: string | null) => !!owner && owner === email?.toLowerCase();

/** The looks an account can choose from: the shared ones, after its own if it has one. */
export const charactersFor = (email?: string | null) => CHARACTERS.filter((c) => !c.owner || owns(c.owner, email));

/** The look an account has before choosing one. */
export const defaultCharacterFor = (email?: string | null): CharacterId =>
	CHARACTERS.find((c) => owns(c.owner, email))?.id ?? DEFAULT_CHARACTER;

/**
 * Where the head is in each picture: its middle across, then hair and chin down,
 * 0 to 1. Every picture is framed differently, so small portraits are cut to this.
 */
export const HEADS: Record<CharacterId, Record<StageId, [middle: number, hair: number, chin: number]>> = {
	f01: { 1: [0.49, 0.11, 0.4], 2: [0.52, 0.03, 0.42], 3: [0.53, 0.055, 0.39], 4: [0.53, 0.03, 0.4] },
	f02: { 1: [0.5, 0.02, 0.49], 2: [0.54, 0.01, 0.52], 3: [0.51, 0.02, 0.53], 4: [0.51, 0.02, 0.5] },
	f03: { 1: [0.48, 0.04, 0.4], 2: [0.44, 0.02, 0.47], 3: [0.42, 0.02, 0.48], 4: [0.4, 0.02, 0.47] },
	f04: { 1: [0.48, 0.01, 0.45], 2: [0.49, 0.01, 0.47], 3: [0.51, 0.01, 0.46], 4: [0.46, 0.01, 0.5] },
	f05: { 1: [0.48, 0.06, 0.44], 2: [0.5, 0.01, 0.64], 3: [0.49, 0.02, 0.38], 4: [0.64, 0.01, 0.48] },
	f06: { 1: [0.46, 0.03, 0.6], 2: [0.47, 0.02, 0.65], 3: [0.43, 0.04, 0.64], 4: [0.46, 0.03, 0.6] },
	m01: { 1: [0.5, 0.03, 0.31], 2: [0.54, 0.01, 0.49], 3: [0.53, 0.01, 0.54], 4: [0.49, 0.01, 0.53] },
	m02: { 1: [0.41, 0.04, 0.6], 2: [0.51, 0.04, 0.66], 3: [0.44, 0.01, 0.62], 4: [0.52, 0.01, 0.64] },
	m03: { 1: [0.47, 0.01, 0.56], 2: [0.5, 0.01, 0.56], 3: [0.5, 0.02, 0.56], 4: [0.46, 0.01, 0.54] },
	m04: { 1: [0.48, 0.01, 0.43], 2: [0.5, 0.01, 0.64], 3: [0.47, 0.02, 0.62], 4: [0.48, 0.01, 0.62] },
	m05: { 1: [0.37, 0.01, 0.43], 2: [0.43, 0.02, 0.47], 3: [0.65, 0.01, 0.52], 4: [0.52, 0.04, 0.47] },
	m06: { 1: [0.44, 0.02, 0.47], 2: [0.5, 0.01, 0.5], 3: [0.48, 0.01, 0.49], 4: [0.48, 0.01, 0.49] },
	me01: { 1: [0.36, 0.06, 0.71], 2: [0.493, 0.03, 0.643], 3: [0.51, 0.02, 0.635], 4: [0.473, 0.015, 0.6] },
};
