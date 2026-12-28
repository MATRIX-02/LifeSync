// The pictures notifications carry in Bloom. They show with the app closed, so
// each is cut to size once and left as a file the phone can read by itself:
// Android through modules/lifesync-notifications, iPhone as an attachment.
import LifeSyncNotifications from "@/modules/lifesync-notifications";
import { SceneId, SCENES } from "@/src/constants/scenes";
import { PlaceId, PLACES } from "@/src/data/habitPlaces";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

/** `moon` is a habit's painting before it is done. */
export type ArtId = `place:${PlaceId}` | `moon:${PlaceId}` | `scene:${SceneId}`;

/** Art.kt reads the same folder. */
const FOLDER = `${FileSystem.documentDirectory}notification-art/`;

interface Cut {
	originX: number;
	originY: number;
	width: number;
	height: number;
}
/** The wide cut skips the top of a habit's painting, which is worn away to the hill above it. */
const CUTS = {
	place: { wide: { originX: 0, originY: 96, width: 1080, height: 540 }, thumb: { originX: 500, originY: 84, width: 556, height: 556 } },
	scene: { wide: { originX: 0, originY: 400, width: 1024, height: 512 }, thumb: { originX: 0, originY: 0, width: 1024, height: 1024 } },
} satisfies Record<string, Record<"wide" | "thumb", Cut>>;
/** The moonlit copies are smaller (generate-habit-places.mjs). */
const MOON = 810 / 1080;
/** Where the thumbnail starts, for paintings whose subject stands further left. */
const LEFT: Partial<Record<PlaceId, number>> = { glass: 310, guitar: 330, meal: 340, boat: 380, tree: 400, laptop: 400, books: 430, weights: 460 };
/** Goes into the file names: raise it when a cut changes, or the old one stays. */
const VERSION = 1;

/** An installed Android app names its pictures "assets_places_glass", which the cutter takes for a file. */
const readable = (uri: string) =>
	Platform.OS === "android" && !uri.includes(":") ? `android.resource://${LifeSyncNotifications?.packageName}/drawable/${uri}` : uri;

async function cut(uri: string, { originX, originY, width: w, height: h }: Cut, scale: number, width: number, to: string) {
	const area = { originX: originX * scale, originY: originY * scale, width: w * scale, height: h * scale };
	const image = await ImageManipulator.manipulate(uri).crop(area).resize({ width }).renderAsync();
	const { uri: made } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.88 });
	await FileSystem.moveAsync({ from: made, to });
}

async function make(id: ArtId): Promise<string> {
	const [kind, name] = id.split(":") as ["place" | "moon" | "scene", string];
	const module = kind === "scene" ? SCENES[name as SceneId] : PLACES[name as PlaceId][kind === "moon" ? "moon" : "day"];
	const cuts = CUTS[kind === "scene" ? "scene" : "place"];
	const asset = Asset.fromModule(module);
	// The hash changes with the picture, so new art is never hidden by an old cut.
	const file = `${name}-${kind === "moon" ? "moon-" : ""}${(asset.hash ?? "0").slice(0, 10)}-${VERSION}`;
	// The thumbnail is written last: when it's there, both are.
	if ((await FileSystem.getInfoAsync(`${FOLDER}${file}-thumb.jpg`)).exists) return file;

	await FileSystem.makeDirectoryAsync(FOLDER, { intermediates: true });
	const { localUri, uri } = await asset.downloadAsync();
	const from = readable(localUri ?? uri);
	const scale = kind === "moon" ? MOON : 1;
	await cut(from, cuts.wide, scale, 1024, `${FOLDER}${file}-wide.jpg`);
	const left = kind === "scene" ? undefined : LEFT[name as PlaceId];
	await cut(from, { ...cuts.thumb, ...(left && { originX: left }) }, scale, 256, `${FOLDER}${file}-thumb.jpg`);
	return file;
}

const made = new Map<ArtId, Promise<string | null>>();

/** The name a notification gives its picture, or null when it couldn't be made. */
export function artFile(id: ArtId): Promise<string | null> {
	let file = made.get(id);
	if (!file) {
		file = make(id).catch((error) => {
			console.warn(`No picture for ${id}:`, error);
			made.delete(id);
			return null;
		});
		made.set(id, file);
	}
	return file;
}

/** iPhone takes the file away when it schedules, so each notification gets a copy. */
export async function attachmentFor(file: string) {
	if (Platform.OS !== "ios") return undefined;
	try {
		const copy = `${FileSystem.cacheDirectory}${file}-${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`;
		await FileSystem.copyAsync({ from: `${FOLDER}${file}-wide.jpg`, to: copy });
		// The types say url and type; the iPhone code reads uri and typeHint.
		return [{ identifier: file, url: copy, type: "public.jpeg", uri: copy, typeHint: "public.jpeg" }];
	} catch {
		return undefined;
	}
}
