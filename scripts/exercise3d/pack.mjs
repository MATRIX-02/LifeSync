// Packs the TalktoFit 3D exercise data (MIT) into the small files the app ships.
//
//   node scripts/exercise3d/pack.mjs <path to a talktofit-3d-exercises checkout>
//
// The original clips store every joint as a 3x4 float matrix. Those are all pure
// rotation + position, so they become 7 int16 columns, delta coded and deflated:
// about 300 MB turns into about 35 MB with errors well under a millimetre.
//
// Out: assets/exercise3d/*.pack       blobs back to back, each one raw deflate
//      src/data/exercise3d/index.json where every blob is
//      src/data/exercise3d/catalog.json what the app lists
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const repo = process.argv[2];
if (!repo) throw new Error("Pass the path to the talktofit-3d-exercises checkout");
const DATA = path.join(repo, "data");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.join(ROOT, "assets", "exercise3d");
const SRC = path.join(ROOT, "src", "data", "exercise3d");
const POS = 8000; // units per metre
const ROT = 16383;
const LIMIT = 32767 / POS;

const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const typed = (Type, bytes) => new Type(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const deflate = (b) => zlib.deflateRawSync(b, { level: 9 });

// ---- one blob: u32 header size, JSON header, then the sections -------------

/** Splits numbers into planes of equal byte weight, which deflate far better. */
function planes(view, size) {
	const n = view.length / size;
	const out = Buffer.alloc(view.length);
	for (let i = 0; i < n; i++) for (let b = 0; b < size; b++) out[(size - 1 - b) * n + i] = view[i * size + b];
	return out;
}
const bytesOf = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

/** Second differences down each column, zigzagged so small numbers stay small. */
function columns(ints, width) {
	const rows = ints.length / width;
	const out = new Uint16Array(ints.length);
	let at = 0;
	for (let c = 0; c < width; c++) {
		let p1 = 0;
		let p2 = 0;
		for (let r = 0; r < rows; r++) {
			const v = ints[r * width + c];
			const d = ((v - (r > 1 ? 2 * p1 - p2 : p1)) << 16) >> 16;
			out[at++] = ((d << 1) ^ (d >> 31)) & 0xffff;
			p2 = p1;
			p1 = v;
		}
	}
	return out;
}

class Blob {
	sections = {};
	parts = [];
	size = 0;
	add(name, kind, count, buffer, extra) {
		this.sections[name] = [kind, count, this.size, ...(extra ?? [])];
		this.parts.push(buffer);
		this.size += buffer.length;
	}
	/** int16 columns, scaled. */
	ints(name, ints, width, scales) {
		this.add(name, "i", ints.length, planes(bytesOf(columns(ints, width)), 2), [width, scales]);
	}
	floats(name, f) {
		this.add(name, "f", f.length, planes(bytesOf(f), 4));
	}
	/** Index lists: differences. */
	u16(name, a) {
		const d = new Uint16Array(a.length);
		for (let i = 0; i < a.length; i++) d[i] = i ? a[i] - a[i - 1] : a[i];
		this.add(name, "u", a.length, planes(bytesOf(d), 2));
	}
	u8(name, a) {
		this.add(name, "b", a.length, bytesOf(a));
	}
	pack(header) {
		const head = Buffer.from(JSON.stringify({ ...header, sections: this.sections }));
		const size = Buffer.alloc(4);
		size.writeUInt32LE(head.length);
		return deflate(Buffer.concat([size, head, ...this.parts]));
	}
}

function quat(m, k) {
	const [a, b, c, , d, e, f, , g, h, i] = m.subarray(k, k + 11);
	const t = a + e + i;
	let q;
	if (t > 0) {
		const s = Math.sqrt(t + 1) * 2;
		q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4];
	} else if (a > e && a > i) {
		const s = Math.sqrt(1 + a - e - i) * 2;
		q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s];
	} else if (e > i) {
		const s = Math.sqrt(1 + e - a - i) * 2;
		q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s];
	} else {
		const s = Math.sqrt(1 + i - a - e) * 2;
		q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s];
	}
	const l = Math.hypot(...q);
	return q.map((x) => x / l);
}

/** Poses: per joint a quaternion and a position. */
function poseInts(samples, joints) {
	const n = samples.length / 12;
	const out = new Int16Array(n * 7);
	const last = [];
	for (let i = 0; i < n; i++) {
		const j = i % joints;
		let q = quat(samples, 12 * i);
		const p = last[j];
		if (p && q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3] < 0) q = q.map((x) => -x);
		last[j] = q;
		for (let c = 0; c < 4; c++) out[7 * i + c] = Math.round(q[c] * ROT);
		for (let c = 0; c < 3; c++) {
			const v = samples[12 * i + 4 * c + 3];
			if (Math.abs(v) > LIMIT) return null;
			out[7 * i + 4 + c] = Math.round(v * POS);
		}
	}
	return out;
}

// ---- packs ------------------------------------------------------------------

const index = { packs: [], entries: {} };
const open = {};
function put(pack, key, blob) {
	const p = (open[pack] ??= { at: 0, parts: [], id: index.packs.push(pack) - 1 });
	index.entries[key] = [p.id, p.at, blob.length];
	p.parts.push(blob);
	p.at += blob.length;
}

const readClip = (file) => {
	const b = fs.readFileSync(file);
	const start = b.readUInt32LE(4);
	const header = JSON.parse(b.subarray(8, start).toString());
	return { header, part: (k) => b.subarray(start + header.layout[k][0], start + header.layout[k][0] + header.layout[k][1]) };
};

const catalog = json(path.join(DATA, "catalog.json"));
const list = catalog.exercises ?? catalog;
const rigs = {};
const votes = {};
for (const file of fs.readdirSync(path.join(DATA, "rigs"))) {
	if (!file.endsWith(".json")) continue;
	const name = file.slice(0, -5);
	rigs[name] = { header: json(path.join(DATA, "rigs", file)), regions: new Map() };
	votes[name] = new Map();
}
const MUSCLES = [...new Set(list.flatMap((e) => e.muscles.map((m) => m.name)))];

for (const e of list) {
	for (const sex of ["male", "female"]) {
		const { header: h, part } = readClip(path.join(DATA, "clips", `${e.id}-${sex}.bin`));
		e.prop = h.prop ?? (h.pieces?.some((p) => p[0].startsWith("gym-cable")) ? "cable" : undefined);
		const rig = rigs[h.rig];
		const joints = rig.header.joints.length;
		const poses = new Set(Object.values(h.paths));
		const offsets = new Set((h.offsets ?? []).flatMap((m) => [m, m + "Ramp"]));
		const blob = new Blob();
		const regions = {};
		for (const key of Object.keys(h.layout)) {
			const raw = part(key);
			if (key === "faces" || /[a-z][LR]$/.test(key)) {
				const id = zlib.crc32(raw).toString(36) + raw.length.toString(36);
				if (!rig.regions.has(id)) rig.regions.set(id, typed(Uint16Array, raw));
				regions[key] = id;
				continue;
			}
			const f = typed(Float32Array, raw);
			if (poses.has(key)) {
				const ints = poseInts(f, joints);
				if (!ints) throw new Error(`${e.id} ${key} is out of range`);
				blob.ints(key, ints, 7 * joints, "p");
			} else if (!offsets.has(key) && /(Parts|Rigid|Bar)$/.test(key) && f.every((v) => Math.abs(v) < LIMIT)) {
				const base = [...poses].find((p) => key.startsWith(p));
				const rows = h.layout[base][1] / 48 / joints;
				blob.ints(key, Int16Array.from(f, (v) => Math.round(v * POS)), f.length / rows, POS);
			} else blob.floats(key, f);
		}
		// Which triangles belong to which muscle, seen over all exercises.
		const faces = typed(Uint16Array, part("faces"));
		let at = 0;
		h.counts.slice(1).forEach((size, i) => {
			const m = MUSCLES.indexOf(e.muscles[i]?.name);
			for (const f of faces.subarray(at, at + size / 3)) {
				const v = votes[h.rig].get(f) ?? votes[h.rig].set(f, {}).get(f);
				v[m] = (v[m] ?? 0) + 1;
			}
			at += size / 3;
		});
		const { layout, rigHash, colors, bounds, steps, ...keep } = h;
		put(`${e.set}-${sex}`, `c/${e.id}-${sex}`, blob.pack({ ...keep, regions }));
	}
}

for (const [name, rig] of Object.entries(rigs)) {
	const bin = fs.readFileSync(path.join(DATA, "rigs", `${name}.bin`));
	const part = (k) => bin.subarray(rig.header.layout[k][0], rig.header.layout[k][0] + rig.header.layout[k][1]);
	const blob = new Blob();
	for (const k of ["weld", "indices"]) blob.u16(k, typed(Uint16Array, part(k)));
	blob.add("uv", "u", part("uv").length / 2, planes(bytesOf((() => {
		const uv = typed(Uint16Array, part("uv"));
		return uv.map((v, i) => (i > 1 ? v - uv[i - 2] : v));
	})()), 2), [2]);
	for (const k of ["spans", "bones"]) blob.u8(k, part(k));
	const bind = typed(Float32Array, part("bind"));
	const wide = bind.reduce((n, v) => Math.max(n, Math.abs(v)), 0.1);
	const scale = Math.floor(32000 / wide);
	const ints = Int16Array.from(bind, (v) => Math.round(v * scale));
	blob.ints("bind", ints, 4, scale);
	const triangles = part("indices").length / 6;
	const muscle = new Uint8Array(triangles);
	for (const [f, v] of votes[name]) muscle[f] = 1 + Number(Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]);
	blob.u8("muscle", muscle);
	for (const [id, a] of rig.regions) blob.u16("r_" + id, a);
	put(`rigs-${name.endsWith("female") ? "female" : "male"}`, `r/${name}`, blob.pack({ joints: rig.header.joints, muscles: MUSCLES }));
}

for (const file of fs.readdirSync(path.join(DATA, "equipment"))) {
	if (!file.endsWith(".json")) continue;
	const name = file.slice(0, -5);
	const h = json(path.join(DATA, "equipment", file));
	const bin = fs.readFileSync(path.join(DATA, "equipment", `${name}.bin`));
	const part = (k) => bin.subarray(h.layout[k][0], h.layout[k][0] + h.layout[k][1]);
	const positions = typed(Float32Array, part("positions"));
	const blob = new Blob();
	const wide = positions.reduce((n, v) => Math.max(n, Math.abs(v)), 0.1);
	const scale = Math.min(POS, Math.floor(32000 / wide));
	blob.ints("positions", Int16Array.from(positions, (v) => Math.round(v * scale)), 3, scale);
	blob.u8("normals", Int8Array.from(typed(Float32Array, part("normals")), (v) => Math.round(v * 127)));
	blob.u16("indices", typed(Uint16Array, part("indices")));
	put("gear", `e/${name}`, blob.pack({ counts: h.counts, colors: h.colors }));
}

// ---- write ------------------------------------------------------------------

for (const f of fs.readdirSync(OUT)) if (f.endsWith(".pack")) fs.unlinkSync(path.join(OUT, f));
let total = 0;
for (const [name, p] of Object.entries(open)) {
	fs.writeFileSync(path.join(OUT, `${name}.pack`), Buffer.concat(p.parts));
	total += p.at;
	if (!/^[a-z]_/.test(name)) console.log(name, (p.at / 1e6).toFixed(2), "MB");
}
fs.writeFileSync(path.join(SRC, "index.json"), JSON.stringify(index));
fs.writeFileSync(
	path.join(SRC, "catalog.json"),
	"[\n" + list.map((e) => JSON.stringify({ id: e.id, name: e.name, set: e.set, prop: e.prop, muscles: e.muscles, mistakes: e.mistakes })).join(",\n") + "\n]\n",
);
fs.writeFileSync(
	path.join(SRC, "packs.ts"),
	`// Written by scripts/exercise3d/pack.mjs. Order matches "packs" in index.json.\nexport const PACKS: number[] = [\n${index.packs.map((p) => `\trequire("@/assets/exercise3d/${p}.pack"),`).join("\n")}\n];\n`,
);
console.log(list.length, "exercises,", index.packs.length, "packs,", (total / 1e6).toFixed(1), "MB");
