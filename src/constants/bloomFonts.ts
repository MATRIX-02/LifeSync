// Bloom's typeface: cuts of Mona Sans (OFL, see assets/fonts/bloom/OFL.txt),
// renamed because the licence reserves the original name. Android ignores
// variable-font axes, hence one file per weight.
export const BLOOM_FONT_FILES = {
	"BloomSans-Regular": require("@/assets/fonts/bloom/BloomSans-Regular.ttf"),
	"BloomSans-Medium": require("@/assets/fonts/bloom/BloomSans-Medium.ttf"),
	"BloomSans-SemiBold": require("@/assets/fonts/bloom/BloomSans-SemiBold.ttf"),
	"BloomSans-Bold": require("@/assets/fonts/bloom/BloomSans-Bold.ttf"),
	"BloomSans-Heading": require("@/assets/fonts/bloom/BloomSans-Heading.ttf"),
	"BloomSans-Display": require("@/assets/fonts/bloom/BloomSans-Display.ttf"),
};

/** Extra wide and black: level numbers only. */
export const BLOOM_DISPLAY = "BloomSans-Display";
export const BLOOM_HEADING = "BloomSans-Heading";

/** The file for a style's weight. Big bold text gets the wide heading cut. */
export function bloomFontFor(weight: unknown, size = 14): string {
	const w = weight === "bold" ? 700 : Number(weight) || 400;
	if (w >= 700) return size >= 20 ? BLOOM_HEADING : "BloomSans-Bold";
	if (w >= 600) return "BloomSans-SemiBold";
	return w >= 500 ? "BloomSans-Medium" : "BloomSans-Regular";
}
