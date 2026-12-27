// Bundles the player into one page: assets/exercise3d/player.html
//
//   cd scripts/exercise3d && npm install && node build.mjs
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = await build({
	entryPoints: [path.join(here, "player", "main.ts")],
	bundle: true,
	minify: true,
	write: false,
	target: "es2020",
	legalComments: "none",
});
const js = out.outputFiles[0].text.replaceAll("</script", "<\\/script");
const page = fs.readFileSync(path.join(here, "page.html"), "utf8").replace("/*PLAYER*/", () => js);
const file = path.join(here, "..", "..", "assets", "exercise3d", "player.html");
fs.writeFileSync(file, page);
console.log((page.length / 1000).toFixed(0), "KB");
