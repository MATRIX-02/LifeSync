// Publishes an over-the-air update: node scripts/ota.mjs --message "..."
// (Not an npm script yet: the scripts in package.json are part of the native
// fingerprint, so editing them would cut off every installed APK. Point
// `npm run ota` here with the next APK release.)
// Options: --channel <name> (default production), --dry (export only).
//
// EAS takes at most 1,000 files per update and the app has more, so the
// exercise pictures that every installed APK already has are left out. The app
// then reads them from the APK. New or changed ones still go in.
// (Expo's own setting for this, assetPatternsToBeBundled, matches nothing on
// Windows and would leave out every file.)
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const LIMIT = 1000;
// The first APK that carries these pictures. Move it only together with a
// change to the native fingerprint, which cuts off the older APKs.
const SINCE = "v3.0.0";
const IN_THE_APK = "assets/exercise3d/thumbs";

const args = process.argv.slice(2);
const value = (name) => {
	const i = args.indexOf(name);
	return i < 0 ? undefined : args[i + 1];
};
const channel = value("--channel") ?? "production";
const message = value("--message");
const dry = args.includes("--dry");
if (!message && !dry) {
	console.error('Say what changed: node scripts/ota.mjs --message "..."');
	process.exit(1);
}

const git = (...a) =>
	execFileSync("git", a, { encoding: "utf8" }).split("\n").filter(Boolean);
// One string, because npx is a .cmd file on Windows and needs a shell.
const run = (command) => {
	const { status } = spawnSync(command, { stdio: "inherit", shell: true });
	if (status !== 0) process.exit(status ?? 1);
};

run("npx expo export --platform android --output-dir dist --clear --dump-sourcemap --dump-assetmap");

const changed = new Set(git("diff", "--name-only", SINCE, "--", IN_THE_APK));
const skip = new Set(
	git("ls-tree", "-r", "--name-only", SINCE, "--", IN_THE_APK)
		.filter((file) => !changed.has(file))
		.map((file) => createHash("md5").update(readFileSync(file)).digest("hex")),
);

const path = "dist/metadata.json";
const metadata = JSON.parse(readFileSync(path, "utf8"));
const android = metadata.fileMetadata.android;
const all = android.assets.length;
android.assets = android.assets.filter((a) => !skip.has(basename(a.path.replaceAll("\\", "/"))));
writeFileSync(path, JSON.stringify(metadata));

// The code itself counts as one file.
const count = android.assets.length + 1;
console.log(`\n${count} files in the update, ${all + 1 - count} read from the APK`);
if (count > LIMIT) {
	console.error(`EAS allows ${LIMIT}. This needs an APK release.`);
	process.exit(1);
}

if (!dry) {
	run(
		`npx eas-cli update --channel ${channel} --platform android --input-dir dist --skip-bundler --non-interactive --message "${message.replaceAll('"', "'")}"`,
	);
}
