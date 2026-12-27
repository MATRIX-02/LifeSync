// Prepares the paintings on the Habits scroll from full-size originals.
//
//   node scripts/generate-habit-places.mjs <folder with sharp> <folder of <id>.png>
//
// Each one becomes two pictures: in daylight (habit done) and in moonlight (not
// yet). Both get the hill along the top that covers the place before, and shade
// on the left where the name goes. FOCUS moves the subject into the part that
// always shows: the top 150 dp or so, right of the name. HILL and RATIO in HabitScroll.tsx match this.
import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(join(resolve(process.argv[2]), "x.js"))("sharp");
const from = resolve(process.argv[3]);
const out = join(root, "assets/places");
mkdirSync(out, { recursive: true });

const W = 1080, H = 640;
/** Ridge lines, 0 to 78 px down (30 dp on a phone). */
const HILLS = [
	"M0 60C180 4 380 6 560 44S900 84 1080 30",
	"M0 22C160 70 340 78 540 40S880 -6 1080 52",
	"M0 48C240 78 420 26 620 12S960 36 1080 66",
	"M0 14C140 6 330 40 520 62S900 60 1080 10",
	"M0 70C200 52 300 8 520 8S820 70 1080 40",
];
/** [zoom, x, y]: where the subject is in the original, 0 to 1. It's brought to 0.6, 0.36. */
const FOCUS = {
	alarm: [1.3, 0.62, 0.42],
	bath: [1.3, 0.6, 0.5],
	bench: [1.2, 0.65, 0.42],
	boat: [1.5, 0.5, 0.65],
	books: [1.4, 0.55, 0.6],
	bottles: [1.7, 0.55, 0.7],
	bridge: [1.4, 0.5, 0.55],
	broom: [1.3, 0.72, 0.48],
	cards: [1.5, 0.6, 0.55],
	coins: [1.4, 0.4, 0.6],
	desk: [1.5, 0.45, 0.72],
	drawers: [1.5, 0.6, 0.5],
	fruit: [1.6, 0.6, 0.62],
	futon: [1.6, 0.5, 0.54],
	glass: [1.5, 0.5, 0.7],
	guitar: [1.5, 0.45, 0.68],
	jars: [1.5, 0.5, 0.55],
	lanterns: [1.3, 0.5, 0.5],
	laptop: [1.7, 0.58, 0.8],
	mat: [1.5, 0.62, 0.72],
	meadow: [1.1, 0.5, 0.55],
	meal: [1.4, 0.5, 0.45],
	mirror: [1.4, 0.65, 0.55],
	mortar: [1.5, 0.6, 0.7],
	oil: [1.4, 0.5, 0.52],
	path: [1.2, 0.55, 0.45],
	plants: [1.3, 0.5, 0.5],
	road: [1.2, 0.55, 0.42],
	tea: [1.6, 0.62, 0.7],
	tree: [1.2, 0.55, 0.42],
	vials: [1.3, 0.45, 0.5],
	weights: [1.6, 0.5, 0.62],
	zen: [1.3, 0.6, 0.42],
};
const slide = (at, most) => Math.round(Math.min(most, Math.max(0, at)));
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`);
const shade = (strength) =>
	svg(`<defs><linearGradient id="a"><stop offset="0" stop-color="#050818" stop-opacity="${strength}"/><stop offset=".38" stop-color="#050818" stop-opacity="${strength * 0.8}"/><stop offset=".78" stop-color="#050818" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#a)"/>`);

const files = readdirSync(from).filter((f) => f.endsWith(".png")).sort();
await Promise.all(
	files.map(async (file, i) => {
		const id = file.slice(0, -4);
		const hill = HILLS[i % HILLS.length];
		const cut = svg(`<path d="${hill}V${H}H0Z" fill="#fff"/>`);
		const ridge = svg(`<path d="${hill}" transform="translate(0 3)" fill="none" stroke="#050818" stroke-width="7"/>`);
		const [zoom, x, y] = FOCUS[id] ?? [1.25, 0.55, 0.5];
		const w = Math.round(W * zoom), h = Math.round(H * zoom);
		const whole = await sharp(join(from, file)).resize(w, h, { fit: "cover" }).removeAlpha().png().toBuffer();
		const base = await sharp(whole).extract({ left: slide(w * x - W * 0.6, w - W), top: slide(h * y - H * 0.36, h - H), width: W, height: H }).png().toBuffer();
		const finish = (img, strength) => sharp(img).composite([{ input: shade(strength) }, { input: ridge }]).png().toBuffer().then((b) => sharp(b).ensureAlpha().composite([{ input: cut, blend: "dest-in" }]).png().toBuffer());
		await sharp(await finish(base, 0.8)).webp({ quality: 76, alphaQuality: 90 }).toFile(join(out, `${id}.webp`));
		// Night: grey turned blue, with a little of the day left in it.
		const blue = await sharp(base).recomb([0.44, 0.56, 0.86].map((c) => [0.3 * c, 0.59 * c, 0.11 * c])).linear([1, 1, 1], [8, 13, 36]).png().toBuffer();
		const trace = await sharp(base).modulate({ brightness: 0.7 }).ensureAlpha(0.2).png().toBuffer();
		const night = await sharp(blue).composite([{ input: trace }]).png().toBuffer();
		await sharp(await finish(night, 0.72)).resize(810).webp({ quality: 70, alphaQuality: 90 }).toFile(join(out, `${id}-moon.webp`));
	}),
);
console.log(files.length, "places");
