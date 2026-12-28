// The runtime version (app.json "runtimeVersion": fingerprint) is a hash of
// everything native. An OTA update only reaches APKs with the same hash.
// Leave the version numbers out of it: `npm run release` bumps them on every
// release, and they'd otherwise make each OTA update target a runtime that no
// installed APK has. See docs/RELEASING.md → "Over-the-air updates".

/** iPhone's icon styles say nothing about which update fits: count only the plain icon, as before 3.1.1. */
function withoutIconStyles(json) {
	const config = JSON.parse(json);
	if (config.ios) delete config.ios.icon;
	for (const plugin of config.plugins ?? []) {
		if (!Array.isArray(plugin) || plugin[0] !== "expo-alternate-app-icons") continue;
		for (const icon of plugin[1]) icon.ios = icon.ios?.light ?? icon.ios;
	}
	return JSON.stringify(config);
}

/** @type {import('expo/fingerprint').Config} */
module.exports = {
	sourceSkips: ["ExpoConfigVersions"],
	fileHookTransform: (source, chunk) => (source.type === "contents" && source.id === "expoConfig" && chunk ? withoutIconStyles(chunk.toString()) : chunk),
};
