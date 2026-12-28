// Puts the Today card (modules/lifesync-day) into the iPhone app.
//
// The card is drawn by the extension expo-live-activity makes, so its code is added to
// that extension's bundle file, which is already part of it. The button's code must be in
// the app as well, because that is where iPhone runs it.
//
// List this BEFORE "expo-live-activity" in app.json: the last one listed works first, and
// this needs the extension to be there.
const { IOSConfig, withXcodeProject } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const BUNDLE = "LiveActivity/LiveActivityWidgetBundle.swift";

module.exports = (config) =>
	withXcodeProject(config, (mod) => {
		const { projectRoot, platformProjectRoot, projectName } = mod.modRequest;
		const read = (file) => fs.readFileSync(path.join(projectRoot, "modules/lifesync-day", file), "utf8");

		const bundleFile = path.join(platformProjectRoot, BUNDLE);
		if (!fs.existsSync(bundleFile)) throw new Error('withDayActivity: list "./plugins/withDayActivity.js" before "expo-live-activity" in app.json.');
		const bundle = fs.readFileSync(bundleFile, "utf8");
		if (!bundle.includes("DayActivityWidget()")) {
			const withDay = bundle.replace(/^(\s*)LiveActivityWidget\(\)/m, "$1LiveActivityWidget()\n$1DayActivityWidget()");
			if (withDay === bundle) throw new Error("withDayActivity: expo-live-activity's widget bundle has changed.");
			const parts = [read("ios/DayAttributes.swift"), read("activity/DayPress.swift"), read("activity/DayActivityWidget.swift")];
			const text = [withDay, ...parts].join("\n").replace(/\r\n/g, "\n");
			const imports = [...new Set(text.match(/^import \w+$/gm))].sort();
			fs.writeFileSync(bundleFile, `${imports.join("\n")}\n${text.replace(/^import \w+\n/gm, "")}`);
		}

		const press = `${projectName}/DayPress.swift`;
		fs.writeFileSync(path.join(platformProjectRoot, press), read("activity/DayPress.swift"));
		if (!mod.modResults.hasFile(press)) IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: press, groupName: projectName, project: mod.modResults });
		return mod;
	});
