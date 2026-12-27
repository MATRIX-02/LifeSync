// Every `Text` in the app renders through this: metro.config.js swaps it in
// for react-native's own Text (native platforms only).
//
// - Text size (Settings > Appearance): scales each explicit fontSize and
//   lineHeight. Text without a fontSize of its own is left alone so nested
//   Text keeps inheriting its parent's (already scaled) size.
// - Samsung (One UI) clips the last letter of bold text ("Profile" →
//   "Profil"): Android measures with the regular face of Samsung's system font
//   but draws the wider bold one. Pinning Roboto and the simple break strategy
//   keeps the measured and drawn widths equal. A style's own fontFamily wins.
// - Bloom design: every weight maps to its own font file (custom fonts can't be
//   emboldened by Android). Nested Text without a weight inherits its parent's.
import React, { useContext } from "react";
import type { Text as TextType } from "react-native";
import { Platform, StyleSheet } from "react-native";
// Full path on purpose: metro.config.js only redirects react-native's
// relative import, so this still resolves to the real Text.
import RNText from "react-native/Libraries/Text/Text";
// @ts-ignore - no type declarations; true inside another Text.
import TextAncestorContext from "react-native/Libraries/Text/TextAncestorContext";
import { bloomFontFor } from "../constants/bloomFonts";
import { textScaleFor, useDisplayPrefsStore } from "../context/displayPrefsStore";
import { useIsBloom } from "../context/gameStore";

const NativeText = RNText as unknown as typeof TextType;

const ANDROID_BASE = Platform.OS === "android" ? { fontFamily: "sans-serif" } : null;

const Text = (props: React.ComponentProps<typeof TextType>) => {
	const scale = useDisplayPrefsStore((s) => textScaleFor(s.textSize));
	const bloom = useIsBloom() && Platform.OS !== "web";
	const nested = useContext(TextAncestorContext as React.Context<boolean>);
	let style = props.style;
	let base: { fontFamily?: string } | null = ANDROID_BASE;
	const flat = bloom || scale !== 1 ? StyleSheet.flatten(style) : undefined;
	if (bloom) {
		base = null;
		if (!flat?.fontFamily && !(nested && !flat?.fontWeight)) {
			base = { fontFamily: bloomFontFor(flat?.fontWeight, flat?.fontSize) };
		}
		// The weight is in the file; asking for it again would smear the glyphs.
		if (flat?.fontWeight) style = [style, { fontWeight: "normal" }];
	}
	if (scale !== 1) {
		if (flat?.fontSize || flat?.lineHeight) {
			style = [
				style,
				{
					...(flat.fontSize ? { fontSize: flat.fontSize * scale } : null),
					...(flat.lineHeight ? { lineHeight: flat.lineHeight * scale } : null),
				},
			];
		}
	}
	return Platform.OS === "android" ? (
		<NativeText textBreakStrategy="simple" {...props} style={[base, style]} />
	) : (
		<NativeText {...props} style={[base, style]} />
	);
};
Text.displayName = "Text";

export default Text;
