// Makes the garden tones for reminders and alarms from scratch (no recordings).
//
//   node scripts/generate-garden-tones.mjs [folder]
//
// Phone speakers barely play anything under 300 Hz, so nothing here depends on it.
// Android keeps the sound a channel was made with: a changed tone needs a new id.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "sounds", "notifications"));
const RATE = 32000;
const TAU = 2 * Math.PI;

let seed = 11;
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
const space = (seconds) => new Float64Array(Math.round(seconds * RATE));
/** Mixes `make(t)` into `out` from `at` seconds on. */
function put(out, at, seconds, gain, make) {
	const from = Math.round(at * RATE);
	const n = Math.min(out.length - from, Math.round(seconds * RATE));
	for (let i = 0; i < n; i++) out[from + i] += make(i / RATE) * gain;
}

// ---- Instruments ----

/** Struck metal, glass or wood: partials [ratio, gain, seconds], with a soft start. */
const struck = (hz, partials, soft = 0.002) => {
	const parts = partials.map(([r, g, d]) => [hz * r, g, d, rand() * Math.PI]);
	return (t) => Math.min(1, t / soft) * parts.reduce((s, [f, g, d, p]) => s + g * Math.exp(-t / d) * Math.sin(TAU * f * t + p), 0);
};
/** A thumb piano: round, with a small wooden tick at the start. */
const petal = (out, at, hz, gain) =>
	put(out, at, 1.8, gain, struck(hz, [[1, 1, 0.42], [2, 0.12, 0.2], [5.4, 0.13, 0.045], [8.9, 0.05, 0.02]], 0.003));
const glass = (out, at, hz, gain) =>
	put(out, at, 2.4, gain, struck(hz, [[1, 1, 0.7], [1.004, 0.5, 0.75], [2.32, 0.42, 0.3], [4.25, 0.2, 0.12], [6.6, 0.07, 0.05]], 0.0012));
/** Each partial is two, slightly apart, which makes the slow shimmer. */
const bowl = (out, at, hz, gain, long = 1) =>
	put(out, at, 5 * long, gain, struck(hz, [[1, 1, 1.3], [1.0035, 0.7, 1.3], [2.71, 0.6, 0.85], [2.718, 0.35, 0.85], [5.1, 0.24, 0.45], [8.2, 0.08, 0.2]].map(([r, g, d]) => [r, g, d * long]), 0.012));
const drop = (out, at, hz, gain) => {
	let phase = 0;
	put(out, at, 0.5, gain, (t) => {
		// The pitch rises as the bubble closes.
		phase += (TAU * hz * (1 + 1.1 * (1 - Math.exp(-t / 0.035)))) / RATE;
		return Math.sin(phase) * Math.exp(-t / 0.07) * Math.min(1, t / 0.002);
	});
};
const knock = (out, at, hz, gain) => {
	let low = 0;
	const body = struck(hz, [[1, 1, 0.07], [1.52, 0.5, 0.05], [2.74, 0.45, 0.028], [4.1, 0.2, 0.014]], 0.0008);
	put(out, at, 0.6, gain, (t) => {
		low += (rand() - low) * 0.35;
		return body(t) + low * 0.9 * Math.exp(-t / 0.006);
	});
};
/** A plucked string (Karplus-Strong): a burst of noise going round, losing its edge. */
function koto(out, at, hz, gain, seconds = 2.2) {
	const size = RATE / hz;
	const n = Math.floor(size);
	const line = Float64Array.from({ length: n + 2 }, () => rand());
	// Plucked near the end: takes away the dull middle.
	const pick = Math.floor(n * 0.13);
	const burst = line.map((v, i) => v - 0.85 * line[(i + pick) % line.length]);
	let soft = 0;
	for (let i = 0; i < burst.length; i++) burst[i] = soft += (burst[i] - soft) * 0.55;
	const from = Math.round(at * RATE);
	const total = Math.min(out.length - from, Math.round(seconds * RATE));
	const past = new Float64Array(total);
	const keep = Math.exp(-size / RATE / 0.55);
	for (let i = 0; i < total; i++) {
		const back = i - size - 0.5;
		const k = Math.floor(back);
		const f = back - k;
		past[i] = i < n ? burst[i] : keep * ((past[Math.max(0, k)] ?? 0) * (1 - f) + (past[Math.max(0, k + 1)] ?? 0) * f) * 0.5 + (i < n ? 0 : keep * 0.5 * ((past[Math.max(0, k + 1)] ?? 0) * (1 - f) + (past[Math.max(0, k + 2)] ?? 0) * f));
		out[from + i] += past[i] * gain * Math.min(1, i / 20);
	}
}

/** A quiet courtyard around it: short echoes that lose their edge. */
function room(dry, wet, tail = 0.72) {
	const out = Float64Array.from(dry);
	for (const [ms, sign] of [[29.7, 1], [37.1, -1], [41.1, 1], [43.7, -1]]) {
		const n = Math.round((ms / 1000) * RATE);
		const line = new Float64Array(n);
		let soft = 0;
		for (let i = 0; i < dry.length; i++) {
			const back = line[i % n];
			soft += (back - soft) * 0.45;
			line[i % n] = dry[i] + soft * tail;
			out[i] += back * wet * 0.5 * sign;
		}
	}
	return out;
}

// ---- Tones ----

const [D5, E5, FS5, A5, B5, D6] = [587.33, 659.26, 739.99, 880, 987.77, 1174.66];
const TONES = {
	// Four notes opening upwards, like the lotus.
	petal: () => {
		const out = space(2.3);
		[D5, FS5, A5, D6].forEach((hz, i) => petal(out, i * 0.13, hz, 0.8 + i * 0.07));
		return room(out, 0.22);
	},
	// A glass bell in the wind.
	glass: () => {
		const out = space(2.6);
		[[0, 1760, 1], [0.21, 2093, 0.6], [0.52, 1760, 0.75], [0.98, 2349, 0.4]].forEach((n) => glass(out, ...n));
		return room(out, 0.16);
	},
	// Two drops into the pond.
	dew: () => {
		const out = space(1.5);
		drop(out, 0, 620, 1);
		drop(out, 0.24, 830, 0.7);
		drop(out, 0.62, 700, 0.35);
		return room(out, 0.4, 0.8);
	},
	// The garden's bamboo spout: it fills, tips and knocks on the stone.
	bamboo: () => {
		const out = space(1.6);
		knock(out, 0, 520, 1);
		knock(out, 0.17, 545, 0.32);
		drop(out, 0.5, 760, 0.28);
		drop(out, 0.63, 940, 0.2);
		return room(out, 0.42, 0.76);
	},
	koto: () => {
		const out = space(2.7);
		[[0, D5, 0.8], [0.16, E5, 0.8], [0.32, A5, 0.95], [0.72, FS5, 0.75]].forEach((n) => koto(out, ...n));
		return room(out, 0.2);
	},
	bowl: () => {
		const out = space(3.6);
		bowl(out, 0, 415, 1, 0.8);
		return room(out, 0.12);
	},
	// Alarms: gentle at first, then sure of themselves.
	alarm_dawn: () => {
		const out = space(15);
		const tune = [D5, A5, FS5, B5, A5, D6];
		for (let at = 0, i = 0; at < 13; at += 0.42, i++) {
			const loud = 0.22 + 0.78 * Math.min(1, at / 8);
			petal(out, at, tune[i % tune.length], loud);
			if (i % 6 === 0) bowl(out, at, D5 / 2, 0.45 * loud, 0.5);
			if (at > 5 && i % 3 === 2) koto(out, at + 0.21, tune[(i + 2) % tune.length] / 2, 0.7 * loud, 1.4);
		}
		return room(out, 0.2);
	},
	alarm_temple: () => {
		const out = space(15);
		[0, 3, 6, 8.4, 10.4, 12.2].forEach((at, i) => {
			const loud = 0.45 + i * 0.11;
			bowl(out, at, 330, loud, 0.9);
			knock(out, at + 1.5 - i * 0.12, 520, 0.4 * loud);
			if (i > 1) glass(out, at + 0.75, 1760, 0.22 * loud);
		});
		return room(out, 0.22, 0.78);
	},
};

// These are nearly all attack: pushed harder, or they sound faint beside the others.
const DRIVE = { koto: 2.4, bamboo: 2.4 };

mkdirSync(OUT, { recursive: true });
for (const [name, make] of Object.entries(TONES)) {
	const samples = make();
	const drive = DRIVE[name] ?? 1.1;
	const top = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
	const end = Math.round(0.25 * RATE);
	const pcm = Buffer.alloc(44 + samples.length * 2);
	pcm.write("RIFF", 0);
	pcm.writeUInt32LE(36 + samples.length * 2, 4);
	pcm.write("WAVEfmt ", 8);
	pcm.writeUInt32LE(16, 16);
	pcm.writeUInt16LE(1, 20);
	pcm.writeUInt16LE(1, 22);
	pcm.writeUInt32LE(RATE, 24);
	pcm.writeUInt32LE(RATE * 2, 28);
	pcm.writeUInt16LE(2, 32);
	pcm.writeUInt16LE(16, 34);
	pcm.write("data", 36);
	pcm.writeUInt32LE(samples.length * 2, 40);
	// A soft limit: as loud as the other tones without clipping.
	samples.forEach((v, i) => pcm.writeInt16LE(Math.round((Math.tanh((v / top) * drive) / Math.tanh(drive)) * 0.8 * 32767 * Math.min(1, (samples.length - i) / end)), 44 + i * 2));
	writeFileSync(path.join(OUT, `ls_${name}.wav`), pcm);
	console.log(`${name}: ${Math.round((samples.length / RATE) * 1000)} ms, ${Math.round(pcm.length / 1024)} KB`);
}
