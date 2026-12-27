import { useEffect, useState } from "react";
import { Keyboard } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";

/**
 * How much of the bottom of the window the keyboard covers, 0 when it's closed.
 * For full-screen modals: drawn edge to edge they aren't resized, and
 * KeyboardAvoidingView leaves a gap behind once the keyboard has gone.
 */
export function useKeyboardHeight(): number {
	const [height, setHeight] = useState(0);
	useEffect(() => {
		const show = Keyboard.addListener("keyboardDidShow", (e) => setHeight(e.endCoordinates.height + (initialWindowMetrics?.insets.bottom ?? 0)));
		const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
		return () => {
			show.remove();
			hide.remove();
		};
	}, []);
	return height;
}
