// Adds to the generated iPhone project what a config plugin would: run after
// `expo prebuild --platform ios` (build-ios.yml does).
//
//   node scripts/ios-extras.mjs          widgets, alarm text, entitlement files
//   node scripts/ios-extras.mjs --sign <LifeSync.app>   puts the entitlements in the build
//
// Not a config plugin on purpose: the plugins count in Android's fingerprint too, so a
// new one would cut every installed APK off from updates.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const GROUP = "group.com.matrix122001.HabitTrackerApp";
const APP = "ios/lifesync-app.entitlements";
const EXTENSION = "ios/lifesync-extension.entitlements";

const sign = process.argv.indexOf("--sign");
if (sign > 0) {
	// Signed by nobody ("-"): the tool that installs it signs again, and reads from here what
	// the app needs. An unsigned build says nothing, and the widgets would stay empty.
	const app = process.argv[sign + 1];
	const run = (path, entitlements) => execFileSync("codesign", ["--force", "--sign", "-", "--entitlements", entitlements, path], { stdio: "inherit" });
	const frameworks = join(app, "Frameworks");
	// From the inside out: codesign refuses an app that holds something unsigned.
	for (const name of existsSync(frameworks) ? readdirSync(frameworks) : []) execFileSync("codesign", ["--force", "--sign", "-", join(frameworks, name)], { stdio: "inherit" });
	run(join(app, "PlugIns/LiveActivity.appex"), EXTENSION);
	run(app, APP);
	console.log(execFileSync("codesign", ["-d", "--entitlements", "-", join(app, "PlugIns/LiveActivity.appex")], { encoding: "utf8" }));
	process.exit(0);
}

const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const bundle = "ios/LiveActivity/LiveActivityWidgetBundle.swift";
if (!existsSync(bundle)) throw new Error("Run expo prebuild --platform ios first.");
let text = read(bundle);
if (!text.includes("TodayHomeWidget()")) {
	const more = text.replace(/^(\s*)DayActivityWidget\(\)$/m, "$1DayActivityWidget()\n$1TodayHomeWidget()\n$1MoneyHomeWidget()");
	if (more === text) throw new Error("The Today card isn't in the widget bundle: withDayActivity has changed.");
	text = [more, read("modules/lifesync-day/ios/SharedStore.swift"), read("modules/lifesync-day/widgets/HomeWidgets.swift")].join("\n");
	const imports = [...new Set(text.match(/^import \w+$/gm))].sort();
	writeFileSync(bundle, `${imports.join("\n")}\n${text.replace(/^import \w+\n/gm, "")}`);
}

const plist = "ios/LifeSync/Info.plist";
const info = read(plist);
if (!info.includes("NSAlarmKitUsageDescription")) {
	const entry = "\t<key>NSAlarmKitUsageDescription</key>\n\t<string>LifeSync rings an alarm at the times you set for a habit.</string>\n";
	writeFileSync(plist, info.replace(/<\/dict>\s*<\/plist>\s*$/, `${entry}</dict>\n</plist>\n`));
}

const file = (keys) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${keys}	<key>com.apple.security.application-groups</key>
	<array>
		<string>${GROUP}</string>
	</array>
</dict>
</plist>
`;
writeFileSync(APP, file(""));
writeFileSync(EXTENSION, file(""));
console.log("Widgets, alarm text and entitlements added.");
