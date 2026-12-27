import { Platform, Vibration } from "react-native";

/** A short tick under the finger. iOS can only buzz for half a second, so it stays quiet there. */
export function tick(ms = 10) {
	if (Platform.OS === "android") Vibration.vibrate(ms);
}
