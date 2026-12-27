// Makes the meditation sounds from scratch (no recordings): four loops and a bowl.
//
//   node scripts/generate-calm-sounds.mjs      (needs ffmpeg)
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "sounds", "calm");
const RATE = 32000;
const LOOP = 36;
const FADE = 4;

let seed = 7;
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
/** Two-pole filter: "low", "band" or "high". */
function filter(kind, hz, q = 0.7) {
	const w = (2 * Math.PI * hz) / RATE;
	const alpha = Math.sin(w) / (2 * q);
	const cos = Math.cos(w);
	const a0 = 1 + alpha;
	const b = kind === "low" ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : kind === "high" ? [(1 + cos) / 2, -1 - cos, (1 + cos) / 2] : [alpha, 0, -alpha];
	let [x1, x2, y1, y2] = [0, 0, 0, 0];
	return (x) => {
		const y = (b[0] * x + b[1] * x1 + b[2] * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
		x2 = x1;
		x1 = x;
		y2 = y1;
		y1 = y;
		return y;
	};
}
/** A slow wander between 0 and 1. */
function drift(seconds) {
	let [from, to, t] = [Math.abs(rand()), Math.abs(rand()), 0];
	return () => {
		t += 1 / (RATE * seconds);
		if (t >= 1) [from, to, t] = [to, Math.abs(rand()), 0];
		return from + (to - from) * t * t * (3 - 2 * t);
	};
}

/** Little sounds scattered in time, each fading out. */
function drops(perSecond, make) {
	let live = [];
	return () => {
		if (Math.abs(rand()) < perSecond / RATE) live.push(make());
		let sum = 0;
		for (const d of live) sum += d();
		if (live.length && Math.abs(rand()) < 0.01) live = live.filter((d) => !d.over?.());
		return sum;
	};
}
const ping = (hz, decay, gain, bend = 0) => {
	let [phase, t] = [0, 0];
	const f = () => {
		t += 1 / RATE;
		phase += (2 * Math.PI * hz * (1 + bend * t)) / RATE;
		return Math.sin(phase) * Math.exp(-t / decay) * gain * Math.min(1, t * 900);
	};
	f.over = () => t > decay * 9;
	return f;
};

const SCENES = {
	rain: () => {
		const [hiss, body, low] = [filter("high", 2600), filter("band", 900, 0.5), filter("low", 240)];
		const sway = drift(5);
		const drip = drops(26, () => ping(1400 + 2600 * Math.abs(rand()), 0.006, 0.12 * Math.abs(rand())));
		return () => {
			const n = rand();
			return (hiss(n) * 0.16 + body(n) * 0.22 + low(n) * 0.35) * (0.75 + 0.25 * sway()) + drip();
		};
	},
	stream: () => {
		const [a, b, c] = [filter("band", 520, 0.8), filter("band", 1500, 0.7), filter("low", 180)];
		const [s1, s2] = [drift(0.35), drift(0.9)];
		const gurgle = drops(16, () => ping(320 + 620 * Math.abs(rand()), 0.03 + 0.03 * Math.abs(rand()), 0.13 * Math.abs(rand()), 5));
		return () => {
			const n = rand();
			return a(n) * (0.25 + 0.4 * s1()) + b(n) * (0.08 + 0.2 * s2()) + c(n) * 0.25 + gurgle();
		};
	},
	night: () => {
		const [air, soft] = [filter("low", 420), filter("low", 110)];
		const sway = drift(7);
		let t = 0;
		const crickets = [[4150, 1.7, 0.2, 0.024], [4620, 2.3, 1.1, 0.016], [3780, 3.1, 0.6, 0.012]];
		return () => {
			t += 1 / RATE;
			const n = rand();
			let x = air(n) * 0.13 * (0.5 + 0.5 * sway()) + soft(n) * 0.5;
			for (const [hz, every, start, gain] of crickets) {
				const p = (t + start) % every;
				if (p < 0.42) x += Math.sin(2 * Math.PI * hz * t) * gain * Math.max(0, Math.sin(2 * Math.PI * 17 * p)) * Math.sin((Math.PI * p) / 0.42);
			}
			return x;
		};
	},
	hum: () => {
		let t = 0;
		const parts = [[110, 0.2, 11], [165, 0.12, 13], [220, 0.08, 17], [277.2, 0.045, 19], [330, 0.04, 23]];
		return () => {
			t += 1 / RATE;
			return parts.reduce((s, [hz, g, slow]) => s + Math.sin(2 * Math.PI * hz * t + 0.4 * Math.sin(t / 3)) * g * (0.6 + 0.4 * Math.sin((2 * Math.PI * t) / slow + hz)), 0);
		};
	},
};

function write(name, samples, level) {
	const top = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
	const pcm = new Int16Array(samples.map((v) => Math.round((v / top) * level * 32767)));
	const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-c:a", "aac", "-b:a", "64k", path.join(OUT, `${name}.m4a`)], { input: Buffer.from(pcm.buffer) });
	if (r.status) throw new Error(String(r.stderr));
	console.log(name);
}

for (const [name, make] of Object.entries(SCENES)) {
	const next = make();
	for (let i = 0; i < RATE; i++) next();
	const raw = Float64Array.from({ length: (LOOP + FADE) * RATE }, next);
	const out = raw.slice(0, LOOP * RATE);
	// The end runs on under the start, so the loop has no seam.
	for (let i = 0; i < FADE * RATE; i++) {
		const t = i / (FADE * RATE);
		out[i] = raw[i] * Math.sin((t * Math.PI) / 2) + raw[LOOP * RATE + i] * Math.cos((t * Math.PI) / 2);
	}
	write(name, out, name === "hum" ? 0.5 : 0.6);
}

// A singing bowl: a few partials that aren't quite in tune, each beating against itself.
const PARTIALS = [[196, 1, 3.6], [531, 0.55, 2.4], [1003, 0.28, 1.5], [1610, 0.12, 0.8]];
write(
	"bowl",
	Float64Array.from({ length: RATE * 8 }, (_, i) => {
		const t = i / RATE;
		const fade = Math.min(1, t * 160) * Math.min(1, (8 - t) / 1.5);
		return PARTIALS.reduce((s, [hz, g, d]) => s + g * Math.exp(-t / d) * (Math.sin(2 * Math.PI * hz * t) + 0.6 * Math.sin(2 * Math.PI * (hz + 0.9) * t)), 0) * fade;
	}),
	0.8,
);
