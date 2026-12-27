// Renders the small pictures in the exercise library: assets/exercise3d/thumbs/<id>.webp
//
//   node scripts/exercise3d/thumbs.mjs <path to Chrome>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const A3D = path.join(ROOT, "assets", "exercise3d");
const OUT = path.join(A3D, "thumbs");
fs.mkdirSync(OUT, { recursive: true });
const data = path.join(ROOT, "src/data/exercise3d");
const index = JSON.parse(fs.readFileSync(path.join(data, "index.json"), "utf8"));
const catalog = JSON.parse(fs.readFileSync(path.join(data, "catalog.json"), "utf8"));
const packs = index.packs.map((p) => fs.readFileSync(path.join(A3D, `${p}.pack`)));
const read = (key) => {
	if (key.startsWith("skin-")) return fs.readFileSync(path.join(A3D, `${key}.webp`)).toString("base64");
	const e = index.entries[key];
	return e ? packs[e[0]].subarray(e[1], e[1] + e[2]).toString("base64") : null;
};

const browser = await puppeteer.launch({ executablePath: process.argv[2], headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const queue = catalog.map((e, i) => [e, i]);
await Promise.all(
	Array.from({ length: 4 }, async () => {
		const page = await (await browser.createBrowserContext()).newPage();
		await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
		await page.setViewport({ width: 170, height: 170, deviceScaleFactor: 2 });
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
		for (let job; (job = queue.shift()); ) {
			const [e, i] = job;
			const ready = new Promise((r) => (done = r));
			const sex = i % 2 ? "female" : "male";
			await page.evaluate((o) => window.app.show(o), { id: e.id, sex, shares: e.muscles.map((m) => m.share), accent: "#ff5a4e", mistakes: [] });
			await ready;
			await page.evaluate(() => (window.app.seek(0.42), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
			const shot = await page.screenshot({ omitBackground: true });
			// Cut to the figure, so a small one fills its place too.
			const cut = await sharp(shot).trim({ background: "#00000000", threshold: 40 }).toBuffer();
			await sharp(cut)
				.resize(168, 168, { fit: "contain", background: "#00000000" })
				.webp({ quality: 58, alphaQuality: 70 })
				.toFile(path.join(OUT, `${e.id}.webp`));
		}
	}),
);
await browser.close();
fs.writeFileSync(
	path.join(data, "thumbs.ts"),
	`// Written by scripts/exercise3d/thumbs.mjs.\nexport const THUMBS: Record<string, number> = {\n${catalog.map((e) => `\t"${e.id}": require("@/assets/exercise3d/thumbs/${e.id}.webp"),`).join("\n")}\n};\n`,
);
console.log(catalog.length, "pictures");
