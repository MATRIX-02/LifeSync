// Renders the still pictures of the body: assets/body/<sex>-<view>.webp, one
// white mask per muscle group to tint on top, and a map of what is where for taps.
//
//   node scripts/exercise3d/stills.mjs <path to Chrome>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const A3D = path.join(ROOT, "assets", "exercise3d");
const OUT = path.join(ROOT, "assets", "body");
const index = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/exercise3d/index.json"), "utf8"));
const W = 540;
const H = 1080;
const CELL = 18;

/** App muscle group -> muscles of the 3D body. */
const GROUPS = {
	chest: ["Chest"],
	shoulders: ["Front Delts", "Side Delts", "Rear Delts"],
	traps: ["Traps"],
	biceps: ["Biceps"],
	triceps: ["Triceps"],
	forearms: ["Forearms"],
	abs: ["Core"],
	obliques: ["Obliques"],
	quadriceps: ["Quads"],
	legs: ["Adductors", "Abductors", "Hip Flexors"],
	hamstrings: ["Hamstrings"],
	glutes: ["Glutes"],
	calves: ["Calves"],
	shins: ["Tibialis"],
	lats: ["Lats"],
	back: ["Upper Back"],
	lower_back: ["Lower Back"],
};
const KEYS = Object.keys(GROUPS);
const VIEWS = { front: [0.27, 0.05, 1], back: [0.27, 0.05, -1] };
const TALL = { male: [0.93, 1.99], female: [0.875, 1.88] };

const read = (key) => {
	if (key.startsWith("skin-")) return fs.readFileSync(path.join(A3D, `${key}.webp`)).toString("base64");
	const e = index.entries[key];
	if (!e) return null;
	return fs.readFileSync(path.join(A3D, `${index.packs[e[0]]}.pack`)).subarray(e[1], e[1] + e[2]).toString("base64");
};

const browser = await puppeteer.launch({ executablePath: process.argv[2], headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const hits = {};
await Promise.all(
	Object.keys(TALL).flatMap((sex) =>
		Object.entries(VIEWS).map(async ([view, from]) => {
			const context = await browser.createBrowserContext();
			const page = await context.newPage();
			await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
			await page.setViewport({ width: W / 2, height: H / 2, deviceScaleFactor: 2 });
			let done = () => {};
			await page.exposeFunction("__post", async (text) => {
				const m = JSON.parse(text);
				for (const k of m.need ?? []) await page.evaluate((k, d) => window.app.give(k, d), k, read(k));
				if (m.error) throw new Error(m.error);
				if (m.loaded) done();
			});
			await page.evaluateOnNewDocument(() => {
				window.ReactNativeWebView = { postMessage: (m) => window.__post(m) };
			});
			await page.goto(pathToFileURL(path.join(A3D, "player.html")).href);
			const [middle, height] = TALL[sex];
			const shoot = async (heat) => {
				const ready = new Promise((r) => (done = r));
				await page.evaluate((o) => window.app.body(o), { sex, heat, frame: { center: [0, middle, 0], from, height, width: 0.9 } });
				await ready;
				await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
				const png = await page.screenshot({ omitBackground: true });
				return sharp(png).ensureAlpha().raw().toBuffer();
			};
			const linear = (v) => (v / 255) ** 2.2;
			const base = await shoot({});
			await sharp(base, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 86, alphaQuality: 95 }).toFile(path.join(OUT, `${sex}-${view}.webp`));
			const best = new Float32Array(W * H);
			const owner = new Uint8Array(W * H).fill(255);
			for (const [g, key] of KEYS.entries()) {
				const lit = await shoot(Object.fromEntries(GROUPS[key].map((m) => [m, [0, 0, 0, 1]])));
				const mask = Buffer.alloc(W * H * 4, 255);
				let sum = 0;
				for (let i = 0; i < W * H; i++) {
					const [r, gr, b] = [linear(base[4 * i]), linear(base[4 * i + 1]), linear(base[4 * i + 2])];
					const lum = 0.3 * r + 0.6 * gr + 0.1 * b;
					const now = 0.3 * linear(lit[4 * i]) + 0.6 * linear(lit[4 * i + 1]) + 0.1 * linear(lit[4 * i + 2]);
					let mark = base[4 * i + 3] < 128 || lum < 0.002 ? 0 : Math.max(0, Math.min(1, (1 - now / lum) / 0.88));
					if (mark < 0.04) mark = 0;
					sum += mark;
					if (mark > 0.3 && mark > best[i]) {
						best[i] = mark;
						owner[i] = g;
					}
					// Creases stay dark: the tint is weaker where the body is in shade.
					const shade = Math.min(1, Math.max(0.12, (Math.sqrt(lum) - 0.12) / 0.6));
					mask[4 * i + 3] = Math.round(255 * mark * shade);
				}
				const file = path.join(OUT, `${sex}-${view}-${key}.webp`);
				if (fs.existsSync(file)) fs.unlinkSync(file);
				if (sum > 350) await sharp(mask, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 40, alphaQuality: 80 }).toFile(file);
			}
			let map = "";
			for (let y = 0; y < H; y += CELL)
				for (let x = 0; x < W; x += CELL) {
					const count = {};
					for (let v = 0; v < CELL; v += 3) for (let u = 0; u < CELL; u += 3) count[owner[(y + v) * W + x + u]] = (count[owner[(y + v) * W + x + u]] ?? 0) + 1;
					delete count[255];
					const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
					map += top ? String.fromCharCode(97 + Number(top[0])) : ".";
				}
			hits[`${sex}-${view}`] = map;
			await context.close();
		}),
	),
);
await browser.close();

const files = new Set(fs.readdirSync(OUT));
const names = Object.keys(hits).sort();
fs.writeFileSync(
	path.join(ROOT, "src/components/bloom/body/stills.ts"),
	`// Written by scripts/exercise3d/stills.mjs from the 3D body (MIT, see scripts/exercise3d/LICENSE.txt).
export const STILL_RATIO = ${W / H};
/** Muscles behind the letters in \`hits\`: "a" is the first. Rows of ${W / CELL} cells. */
export const HIT_KEYS = ${JSON.stringify(KEYS)} as const;
export const HIT_COLUMNS = ${W / CELL};

export const STILLS = {
${names
	.map(
		(n) => `	"${n}": {
		base: require("@/assets/body/${n}.webp"),
		masks: {
${KEYS.filter((k) => files.has(`${n}-${k}.webp`)).map((k) => `			${k}: require("@/assets/body/${n}-${k}.webp"),`).join("\n")}
		},
		hits: "${hits[n]}",
	},`,
	)
	.join("\n")}
} as const;
`,
);
console.log(files.size, "pictures");
