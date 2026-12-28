// Small copies of the habit paintings for the Today card on iPhone. A Live
// Activity can't read the app's files, so its pictures are built into it:
// expo-live-activity copies everything in assets/liveActivity.
//
//   node scripts/generate-day-thumbs.mjs <folder with sharp>
//
// Run it again after a painting in assets/places changes. The crop is the one in
// src/services/notificationArt.ts. iPhone refuses an activity whose picture has
// more pixels than its place on the screen has points (160 high), hence SIZE.
import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(join(resolve(process.argv[2] ?? root), "x.js"))("sharp");
const from = join(root, "assets/places");
const out = join(root, "assets/liveActivity");
mkdirSync(out, { recursive: true });

const SIZE = 156;
const BOX = { left: 500, top: 84, width: 556, height: 556 };
const LEFT = { glass: 310, guitar: 330, meal: 340, boat: 380, tree: 400, laptop: 400, books: 430, weights: 460 };

const names = readdirSync(from).filter((f) => f.endsWith(".webp") && !f.endsWith("-moon.webp")).map((f) => f.slice(0, -5));
let bytes = 0;
for (const name of names) {
	const { size } = await sharp(join(from, `${name}.webp`))
		.extract({ ...BOX, left: LEFT[name] ?? BOX.left })
		.resize(SIZE, SIZE)
		.jpeg({ quality: 86 })
		.toFile(join(out, `place-${name}.jpg`));
	bytes += size;
}
console.log(`${names.length} pictures, ${Math.round(bytes / 1024)} KB`);
