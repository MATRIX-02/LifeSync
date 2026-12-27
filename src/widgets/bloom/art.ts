// Drawings for the Bloom widgets, as SVG text: widgets can't run the app's
// own components.
import type { WidgetHabit } from "../TodayHabitsWidget";

/** The logo's petal, standing on its tip at (0, 0) and `l` tall. */
const petal = (w: number, l: number) =>
	`M0 0C${w} ${-l * 0.28} ${0.8 * w} ${-l * 0.74} 0 ${-l}C${-0.8 * w} ${-l * 0.74} ${-w} ${-l * 0.28} 0 0Z`;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** `t` of the way from a to b. */
export const blend = (a: string, b: string, t: number) => {
	const [x, y] = [hex(a), hex(b)];
	return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}` as `#${string}`;
};

// Without a width and height the widget renderer fits the drawing into a square.
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/** One petal per habit in its colour, as far open as it's done. */
export function lotusSvg(habits: Pick<WidgetHabit, "color" | "done" | "target">[], ground: string, empty: string) {
	const [w, h, l] = [200, 120, 108];
	const list = habits.slice(0, 15);
	const n = list.length;
	const step = n > 1 ? Math.min(26, 156 / (n - 1)) : 0;
	const mid = (n - 1) / 2;
	const wide = l * Math.min(0.22, 0.08 + 0.95 / Math.max(1, n));
	const body = list
		.map((habit, i) => ({ habit, i }))
		.sort((a, b) => Math.abs(b.i - mid) - Math.abs(a.i - mid))
		.map(({ habit, i }) => {
			const a = (i - mid) * step;
			const len = l * (1 - (0.2 * Math.abs(a)) / 78);
			const share = Math.min(1, habit.done / Math.max(1, habit.target));
			const back = `<path d="${petal(wide, len)}" fill="${blend(ground, habit.color, 0.2)}" stroke="${blend(ground, habit.color, 0.55)}" stroke-width="1.6"/>`;
			const front = share > 0 ? `<path d="${petal(wide * (0.35 + 0.65 * share), len * (0.35 + 0.65 * share))}" fill="${habit.color}" stroke="${ground}" stroke-width="1.2"/>` : "";
			return `<g transform="translate(100 116) rotate(${a.toFixed(1)})">${back}${front}</g>`;
		})
		.join("");
	const bud = n ? "" : [-52, -26, 26, 52, 0].map((a) => `<path transform="translate(100 116) rotate(${a})" d="${petal(22, 96)}" fill="${empty}" stroke="${ground}" stroke-width="1.6"/>`).join("");
	return svg(w, h, body + bud);
}

/** The glass from the Food table. */
export function glassSvg(level: number, line: string) {
	const share = level <= 0 ? 0 : 0.06 + 0.82 * Math.min(1, level);
	const y = 164 - 154 * share;
	const water = share
		? `<g clip-path="url(#g)"><path d="M0 ${y - 4}q13 -9 26 0t26 0t26 0t26 0V180H0Z" fill="#7CCBEB"/><path d="M0 ${y + 3}q13 9 26 0t26 0t26 0t26 0V180H0Z" fill="#38A3D8"/></g>`
		: "";
	const body = "M4 10V146Q4 168 26 168H78Q100 168 100 146V10Z";
	return svg(
		104,
		174,
		`<defs><clipPath id="g"><path d="${body}"/></clipPath></defs><path d="${body}" fill="#DDF2FB" fill-opacity="0.35"/>${water}
<path d="M18 30V136" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="7" stroke-linecap="round"/>
<path d="M4 10V146Q4 168 26 168H78Q100 168 100 146V10" fill="none" stroke="${line}" stroke-width="4.5"/>
<ellipse cx="52" cy="10" rx="48" ry="6.5" fill="#FFFFFF" fill-opacity="0.35" stroke="${line}" stroke-width="4"/>`,
	);
}

/** A pond whose water stands at what's left of the month's money. */
export function pondSvg(left: number, water: string, deep: string, ground: string) {
	const y = 74 - 62 * Math.max(0, Math.min(1, left));
	return svg(
		300,
		80,
		`<rect width="300" height="80" fill="${ground}"/><path d="M0 ${y}q19 -7 38 0t38 0t38 0t38 0t38 0t38 0t38 0t38 0V80H0Z" fill="${water}" fill-opacity="0.55"/><path d="M0 ${y + 6}q19 7 38 0t38 0t38 0t38 0t38 0t38 0t38 0t38 0V80H0Z" fill="${deep}"/>`,
	);
}

/** Seven slanted bars, one per day: the shape of the hall. */
export function weekSvg(minutes: number[], on: string, off: string) {
	const top = Math.max(45, ...minutes);
	return svg(
		210,
		84,
		minutes
			.map((m, i) => {
				const h = m > 0 ? 16 + (60 * m) / top : 10;
				const x = 6 + i * 29;
				const lean = h * 0.22;
				return `<path d="M${x} 80L${x + lean} ${80 - h}H${x + lean + 17}L${x + 17} 80Z" fill="${m > 0 ? on : off}"/>`;
			})
			.join(""),
	);
}

export const circleSvg = (fill: string, stroke: string, tick: string | null) =>
	svg(32, 32, `<circle cx="16" cy="16" r="13.5" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>${tick ? `<path d="M10 16.500L14.300 21L22.500 11.500" fill="none" stroke="${tick}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ""}`);

export const flameSvg = svg(
	24,
	24,
	`<path d="M12.500 1.500C13.500 6 19.500 8.500 19.500 15A7.500 7.500 0 0 1 4.500 15C4.500 11.500 6.500 9.500 7.500 7.500C8.500 9 9.300 9.700 10.300 10C10.300 6.500 10.800 3.700 12.500 1.500Z" fill="#FFB23E"/><path d="M12 12C12.500 14 15 14.800 15 17.300A3 3 0 0 1 9 17.300C9 15 11 14 12 12Z" fill="#FFF0C9"/>`,
);

/** Darkens the top or bottom of a picture so words stay readable on it. */
export const shadeSvg = (w: number, h: number, from: "top" | "bottom" | "left") =>
	svg(
		w,
		h,
		`<defs><linearGradient id="s" ${from === "left" ? 'x1="0" y1="0" x2="1" y2="0"' : from === "top" ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0" y1="1" x2="0" y2="0"'}><stop offset="0" stop-color="#070B1C" stop-opacity="0.86"/><stop offset="0.55" stop-color="#070B1C" stop-opacity="0.45"/><stop offset="1" stop-color="#070B1C" stop-opacity="0.05"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/>`,
	);
