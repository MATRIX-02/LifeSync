// expo-updates lists the bundled fonts and pictures in assets/app.manifest, but
// its Gradle task doesn't watch them: an incremental release build keeps the
// old list, and the app then stops at launch on the first new font ("Unable to
// download asset from url:"). This makes the task run every time.
const { withAppBuildGradle } = require("expo/config-plugins");

const MARK = "// withFreshUpdatesResources";
const CODE = `
${MARK}
tasks.matching { it.name.startsWith("create") && it.name.endsWith("UpdatesResources") }.configureEach {
    outputs.upToDateWhen { false }
}
`;

module.exports = (config) =>
	withAppBuildGradle(config, (c) => {
		if (!c.modResults.contents.includes(MARK)) c.modResults.contents += CODE;
		return c;
	});
