// The runtime version (app.json "runtimeVersion": fingerprint) is a hash of
// everything native. An OTA update only reaches APKs with the same hash.
// Leave the version numbers out of it: `npm run release` bumps them on every
// release, and they'd otherwise make each OTA update target a runtime that no
// installed APK has. See docs/RELEASING.md → "Over-the-air updates".

/** What only iPhone uses says nothing about which update fits an APK: count it as it was in 3.1.0. */
function withoutIphone(json) {
	const config = JSON.parse(json);
	if (config.ios) {
		delete config.ios.icon;
		delete config.ios.runtimeVersion;
	}
	for (const plugin of config.plugins ?? []) {
		if (!Array.isArray(plugin) || plugin[0] !== "expo-alternate-app-icons") continue;
		for (const icon of plugin[1]) icon.ios = icon.ios?.light ?? icon.ios;
	}
	return JSON.stringify(config);
}

/** @type {import('expo/fingerprint').Config} */
module.exports = {
	sourceSkips: ["ExpoConfigVersions"],
	fileHookTransform: (source, chunk) => (source.type === "contents" && source.id === "expoConfig" && chunk ? withoutIphone(chunk.toString()) : chunk),
};
