// Hands the 3D page its files. They ship inside the app as a few packs (see
// scripts/exercise3d/pack.mjs), so this works offline.
import { PACKS } from "@/src/data/exercise3d/packs";
import { Asset } from "expo-asset";
import { File } from "expo-file-system";

type Index = { packs: string[]; entries: Record<string, [pack: number, at: number, size: number]> };

const SKINS: Record<string, number> = {
	"skin-male": require("@/assets/exercise3d/skin-male.webp"),
	"skin-female": require("@/assets/exercise3d/skin-female.webp"),
};

const opened = new Map<number, Promise<File>>();

/** Android keeps bundled files inside the APK; the first use of each copies it out. */
function open(module: number) {
	let file = opened.get(module);
	if (!file) {
		file = Asset.fromModule(module)
			.downloadAsync()
			.then((a) => new File(a.localUri ?? a.uri));
		file.catch(() => opened.delete(module));
		opened.set(module, file);
	}
	return file;
}

/** One file as base64, or null when it doesn't exist. */
export async function readPacked(key: string): Promise<string | null> {
	if (SKINS[key]) return (await open(SKINS[key])).base64();
	const index: Index = require("@/src/data/exercise3d/index.json");
	const entry = index.entries[key];
	if (!entry) return null;
	const [pack, at, size] = entry;
	const handle = (await open(PACKS[pack])).open();
	try {
		handle.offset = at;
		return encode(handle.readBytes(size));
	} finally {
		handle.close();
	}
}

let page: Promise<string> | null = null;
export function readPage() {
	page ??= open(require("@/assets/exercise3d/player.html")).then((f) => f.text());
	page.catch(() => (page = null));
	return page;
}

function encode(bytes: Uint8Array) {
	let text = "";
	// In pieces: too many arguments at once overflow the stack.
	for (let i = 0; i < bytes.length; i += 8190) text += btoa(String.fromCharCode(...bytes.subarray(i, i + 8190)));
	return text;
}
