import type * as HapticsModule from "expo-haptics";
import { Platform, Vibration } from "react-native";

// Only in the iPhone app (left out of Android in package.json), and missing from builds made before it was added.
let haptics: typeof HapticsModule | null | undefined;
function iphone() {
	if (haptics === undefined) {
		try {
			haptics = require("expo-haptics") as typeof HapticsModule;
		} catch {
			haptics = null;
		}
	}
	return haptics;
}

/** A short tick under the finger. The longer, the firmer: iPhone has strengths instead of lengths. */
export function tick(ms = 10) {
	if (Platform.OS === "android") return Vibration.vibrate(ms);
	const h = iphone();
	void h?.impactAsync(ms < 16 ? h.ImpactFeedbackStyle.Light : ms < 45 ? h.ImpactFeedbackStyle.Medium : h.ImpactFeedbackStyle.Heavy).catch(() => undefined);
}
