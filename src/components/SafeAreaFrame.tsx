/**
 * Applies the system-bar insets once, for the whole app.
 *
 * Android 15 ignores `windowOptOutEdgeToEdgeEnforcement` and Android 16
 * (targetSdk 36) removes it entirely, so every app now draws edge to edge
 * whether it asks to or not. This project had `edgeToEdgeEnabled: false`, which
 * meant it never set up inset handling - so content rendered underneath the
 * status bar at the top and the navigation bar at the bottom.
 *
 * Rather than adding a SafeAreaView to each of the twelve screens that lacked
 * one, the padding is applied here, once, and the screens all use plain Views.
 *
 * Do NOT reintroduce `SafeAreaView` inside this frame. It is a NATIVE component
 * (RNCSafeAreaView) that reads insets from the platform directly and ignores
 * the JS SafeAreaInsetsContext, so it cannot be told that a parent already
 * consumed them - it simply pads a second time, leaving a large empty band at
 * the top. Use `useSafeAreaInsets()` if a screen ever needs the raw values.
 *
 * Left/right are the notch or camera with the phone on its side. They are
 * applied here too, so nothing ends up behind it.
 */

import { useColors } from "@/src/context/themeContext";
import { useIsBloom } from "@/src/context/gameStore";
import { useSegments } from "expo-router";
import React, { createContext, useContext } from "react";
import { View } from "react-native";
import {
	initialWindowMetrics,
	SafeAreaInsetsContext,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

/** Bloom pictures run up behind the status bar, so those screens pad themselves. */
const TopInset = createContext(0);
/** Status bar height a screen has to leave clear itself. 0 when the frame already did. */
export const useTopInset = () => useContext(TopInset);

/**
 * Top padding for a full-screen modal, which the frame doesn't reach: the
 * design's own gap, or more where a notch or Dynamic Island needs it.
 */
export const clearOfNotch = (gap: number) => Math.max(gap, (initialWindowMetrics?.insets.top ?? 0) + 8);

/** Always the same object: a new one would redraw everything that reads the insets. */
const NONE = { top: 0, bottom: 0, left: 0, right: 0 };

export const SafeAreaFrame: React.FC<{ children: React.ReactNode }> = ({
	children,
}) => {
	const insets = useSafeAreaInsets();
	// The padded strips sit behind the status and navigation bars. Without an
	// explicit colour they show the raw window background, which reads as two
	// mismatched bands in dark mode.
	const theme = useColors();
	const bloom = useIsBloom();
	const segments = useSegments() as string[];
	const bleed = bloom && segments[0] === "(tabs)";

	return (
		<View
			style={{
				flex: 1,
				paddingTop: bleed ? 0 : insets.top,
				paddingBottom: insets.bottom,
				paddingLeft: insets.left,
				paddingRight: insets.right,
				backgroundColor: theme.background,
			}}
		>
			<SafeAreaInsetsContext.Provider value={NONE}>
				<TopInset.Provider value={bleed ? insets.top : 0}>{children}</TopInset.Provider>
			</SafeAreaInsetsContext.Provider>
		</View>
	);
};

export default SafeAreaFrame;
