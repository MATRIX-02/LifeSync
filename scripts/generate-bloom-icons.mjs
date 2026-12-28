// Draws the lotus app icon and its colourings from src/constants/logoMark.json.
//
//   npm install --no-save sharp && node scripts/generate-bloom-icons.mjs
//
// Pass a folder that holds node_modules/sharp to use that copy instead.
// The two-leaf icons (app-icons/leaf*, light, black, ocean) come from
// generate-icons.py. Icons are baked into the build: rebuild to see a change.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(join(process.argv[2] ?? root, "x.js"))("sharp");
const out = join(process.argv[3] ?? join(root, "assets", "images"));
const { center, left, right, dy } = JSON.parse(readFileSync(join(root, "src/constants/logoMark.json"), "utf8"));

// One shape, one colour, one ground.
const LOOKS = {
	night: { bg: "#0B1026", ink: "#FFFFFF" },
	blossom: { bg: "#F4A9BA", ink: "#43122A" },
	paper: { bg: "#F6F1E7", ink: "#0B1026" },
};

const mark = (ink) => `<g fill="${ink}" transform="translate(0 ${dy})"><path d="${left}"/><path d="${right}"/><path d="${center}"/></g>`;
const svg = (size, scale, body, bg) =>
	Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-512 -512 1024 1024">${bg ? `<rect x="-512" y="-512" width="1024" height="1024" fill="${bg}"/>` : ""}<g transform="scale(${scale})">${body}</g></svg>`,
	);
// iOS tiles must not have transparency.
const save = (name, buffer, solid) => (solid ? sharp(buffer).flatten({ background: solid }).removeAlpha() : sharp(buffer)).png({ compressionLevel: 9 }).toFile(join(out, name));

// Android crops the foreground to about two thirds, so it's drawn smaller there.
const TILE = 0.86, FRONT = 0.58;
const { night } = LOOKS;
await save("icon.png", svg(1024, TILE, mark(night.ink), night.bg), night.bg);
await save("adaptive-icon.png", svg(1024, FRONT, mark(night.ink)));
await save("monochrome-icon.png", svg(1024, FRONT, mark("#FFFFFF")));
// 200 dp wide on the opening screen, the mark three quarters of that.
await save("splash-icon.png", svg(1024, 1, mark(night.ink)));
await save("notification-icon.png", svg(96, 1.26, mark("#FFFFFF")));
// The Dynamic Island takes pictures up to 4 KB.
await save("../liveActivity/lotus.png", svg(84, 1.2, mark("#FFFFFF")));
await save("favicon.png", svg(48, 0.95, mark(night.ink), night.bg));
for (const name of ["blossom", "paper"]) {
	await save(`app-icons/${name}.png`, svg(1024, TILE, mark(LOOKS[name].ink), LOOKS[name].bg), LOOKS[name].bg);
	await save(`app-icons/${name}-foreground.png`, svg(1024, FRONT, mark(LOOKS[name].ink)));
}

// iPhone's other icon styles. Dark: the mark alone, on the dark ground iOS puts behind it.
// Tinted: shades of grey on black, which iOS colours; the clear style is made from it too.
const style = async (name, markOnly) => {
	await sharp(markOnly).png({ compressionLevel: 9 }).toFile(join(out, `app-icons/ios/${name}-dark.png`));
	await sharp(markOnly).flatten({ background: "#000000" }).grayscale().normalise().removeAlpha().png({ compressionLevel: 9 }).toFile(join(out, `app-icons/ios/${name}-tinted.png`));
};
mkdirSync(join(out, "app-icons/ios"), { recursive: true });
await style("lotus", svg(1024, TILE, mark("#FFFFFF")));
await style("blossom", svg(1024, TILE, mark(LOOKS.blossom.bg)));
await style("paper", svg(1024, TILE, mark(LOOKS.paper.bg)));
// The leaf ones only exist as pictures: the Android foreground, at the size of the tile (0.60 against 0.55).
for (const name of ["leaf", "light", "black", "ocean"]) {
	const big = Math.round((1024 * 0.6) / 0.55);
	const edge = Math.floor((big - 1024) / 2);
	await style(name, await sharp(join(out, `app-icons/${name}-foreground.png`)).ensureAlpha().resize(big, big).extract({ left: edge, top: edge, width: 1024, height: 1024 }).png().toBuffer());
}
