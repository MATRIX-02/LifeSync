const parse = (hex: string) => {
	const m = /^#([0-9a-f]{6})/i.exec(hex);
	if (!m) return null;
	const n = parseInt(m[1], 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Blends `a` towards `b` (0 = a, 1 = b). Returns `a` if either isn't #RRGGBB. */
export function mix(a: string, b: string, amount: number): string {
	const x = parse(a);
	const y = parse(b);
	if (!x || !y) return a;
	return `#${x
		.map((c, i) => Math.round(c + (y[i] - c) * amount).toString(16).padStart(2, "0"))
		.join("")}`;
}

/** Black or white, whichever reads better on `background`. */
export function readableOn(background: string): string {
	const c = parse(background);
	if (!c) return "#FFFFFF";
	const [r, g, b] = c.map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.06 ? "#FFFFFF" : "#0B0F14";
}

/** Words on a filled colour: white, or a deep shade of the colour itself. */
export const inkOn = (color: string) => (readableOn(color) === "#FFFFFF" ? "#FFFFFF" : mix(color, "#000000", 0.8));

/** Words on a button: big and bold, so white is fine from a lower contrast than running text. */
export function labelOn(color: string): string {
	const c = parse(color);
	if (!c) return "#FFFFFF";
	const [r, g, b] = c.map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 3 ? "#FFFFFF" : mix(color, "#000000", 0.8);
}
