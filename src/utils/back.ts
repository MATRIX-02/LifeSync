// Going up one level inside a page. On Android this is the phone's own back button. An
// iPhone has none, and React Native's BackHandler does nothing there, so the same
// handlers are kept here and answered by the swipe from the edge (EdgeSwipe).
import { BackHandler as Android, Platform } from "react-native";

type Handler = () => boolean | null | undefined;
const handlers: Handler[] = [];

/** Use this in place of React Native's. */
export const BackHandler = {
	addEventListener(event: "hardwareBackPress", handler: Handler): { remove: () => void } {
		if (Platform.OS === "android") return Android.addEventListener(event, handler);
		handlers.push(handler);
		return {
			remove: () => {
				const i = handlers.lastIndexOf(handler);
				if (i >= 0) handlers.splice(i, 1);
			},
		};
	},
};

export const hasLevelUp = () => handlers.length > 0;
/** The newest one first, until one says it went back. */
export const goLevelUp = () => [...handlers].reverse().some((handler) => handler());
