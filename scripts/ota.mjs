// Publishes an over-the-air update: node scripts/ota.mjs --message "..."
// (Not an npm script yet: the scripts in package.json are part of the native
// fingerprint, so editing them would cut off every installed APK. Point
// `npm run ota` here with the next APK release.)
// Options: --channel <name> (default production), --dry (export only),
// --only android|ios, --ios-built (after an iPhone build: from now on send it updates).
//
// EAS takes at most 1,000 files per update and the app has more, so the
// exercise pictures that every installed APK already has are left out. The app
// then reads them from the APK. New or changed ones still go in.
// (Expo's own setting for this, assetPatternsToBeBundled, matches nothing on
// Windows and would leave out every file.)
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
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
const git = (...a) =>
	execFileSync("git", a, { encoding: "utf8" }).split("\n").filter(Boolean);
// One string, because npx is a .cmd file on Windows and needs a shell.
const run = (command) => {
	const { status } = spawnSync(command, { stdio: "inherit", shell: true });
	if (status !== 0) process.exit(status ?? 1);
};

// ---- iPhone's version ----
// Its fingerprint comes out differently on GitHub's Mac than here, so app.json gives it a
// name instead ("ios-1") and ios-runtime.json remembers what the native parts were when
// that build was made. Changed since: the update could crash it, so it isn't sent.
const IOS_FILE = "ios-runtime.json";
const iosNow = () => {
	const out = execFileSync("npx expo-updates fingerprint:generate --platform ios", { encoding: "utf8", shell: true, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
	const hash = createHash("sha1").update(JSON.parse(out.slice(out.indexOf("{"))).hash);
	for (const file of ["scripts/ios-extras.mjs", ...git("ls-files", "modules/lifesync-day")]) hash.update(readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
	return { version: JSON.parse(readFileSync("app.json", "utf8")).expo.ios.runtimeVersion, native: hash.digest("hex") };
};
if (args.includes("--ios-built")) {
	const now = iosNow();
	const old = existsSync(IOS_FILE) ? JSON.parse(readFileSync(IOS_FILE, "utf8")) : null;
	if (old && old.version === now.version && old.native !== now.native) {
		console.error(`The native parts changed since "${old.version}". Give expo.ios.runtimeVersion in app.json the next name before building.`);
		process.exit(1);
	}
	writeFileSync(IOS_FILE, `${JSON.stringify(now, null, "\t")}\n`);
	console.log(`Updates now go to iPhone builds "${now.version}".`);
	process.exit(0);
}
if (!message && !dry) {
	console.error('Say what changed: node scripts/ota.mjs --message "..."');
	process.exit(1);
}

const changed = new Set(git("diff", "--name-only", SINCE, "--", IN_THE_APK));
const skip = new Set(
	git("ls-tree", "-r", "--name-only", SINCE, "--", IN_THE_APK)
		.filter((file) => !changed.has(file))
		.map((file) => createHash("md5").update(readFileSync(file)).digest("hex")),
);

function publish(platform) {
	const dir = platform === "android" ? "dist" : "dist/ios";
	run(`npx expo export --platform ${platform} --output-dir ${dir} --clear --dump-sourcemap --dump-assetmap`);
	const path = `${dir}/metadata.json`;
	const metadata = JSON.parse(readFileSync(path, "utf8"));
	const files = metadata.fileMetadata[platform];
	const all = files.assets.length;
	files.assets = files.assets.filter((a) => !skip.has(basename(a.path.replaceAll("\\", "/"))));
	writeFileSync(path, JSON.stringify(metadata));

	// The code itself counts as one file.
	const count = files.assets.length + 1;
	console.log(`\n${platform}: ${count} files in the update, ${all + 1 - count} read from the app`);
	if (count > LIMIT) {
		console.error(`EAS allows ${LIMIT}. This needs a new build.`);
		process.exit(1);
	}
	if (dry) return;
	run(`npx eas-cli update --channel ${channel} --platform ${platform} --input-dir ${dir} --skip-bundler --non-interactive --message "${message.replaceAll('"', "'")}"`);
}

const only = value("--only");
if (only !== "ios") publish("android");
if (only !== "android") {
	const built = existsSync(IOS_FILE) ? JSON.parse(readFileSync(IOS_FILE, "utf8")) : null;
	const now = iosNow();
	if (!built) console.log("\niPhone: skipped, no build is recorded (--ios-built).");
	else if (built.version !== now.version || built.native !== now.native) console.log("\niPhone: SKIPPED, its native parts changed. It needs a new build.");
	else publish("ios");
}
