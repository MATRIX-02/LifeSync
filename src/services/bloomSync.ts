// Saves what is made in Bloom and can't be worked out from saved activity: extra XP,
// today's quests, the 66 days, the character, reading and quiet minutes.
// Tables: scripts/bloom-progress.sql.
//
// The phone keeps its own copy, so all of it works offline, and this brings the two
// together: everything here can be combined in any order, any number of times, without
// counting twice. It doesn't use the offline queue; what didn't get through is still on
// the phone, and goes up the next time.
import { supabaseDirect } from "@/src/config/supabase";
import { Sitting, useCalmStore } from "@/src/context/calmStore";
import { bankOf, Player, totalOf, useGameStore } from "@/src/context/gameStore";
import { Reading, useReadStore } from "@/src/context/readStore";
import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";
import { fetchAllRows } from "./fetchAllRows";
import { dayNumber } from "./game/xp";
import { eraseLook } from "./lookSync";

type Readings = Record<string, Reading>;

/** The row in bloom_progress, with times in ms. */
export interface ProgressRow {
	character: string | null;
	character_at: number | null;
	seen_level: number | null;
	journey_start: number | null;
	journeys: number;
	journey_at: number | null;
	readings: Readings;
	reset_at: number | null;
}

/** What one account has, on the phone or on the server. */
export interface Progress {
	row: ProgressRow | null;
	xp: Record<string, number>;
	sittings: Sitting[];
}

const TIMES = ["character_at", "journey_at", "reset_at"] as const;
const ms = (value: unknown) => (value ? new Date(value as string).getTime() : null);
const later = (a?: number | null, b?: number | null) => Math.max(a ?? 0, b ?? 0) || null;

// ---- Putting two copies together ----

function joinReadings(a: Readings, b: Readings): Readings {
	const out = { ...a };
	for (const [book, theirs] of Object.entries(b)) {
		const mine = out[book];
		if (!mine) {
			out[book] = theirs;
			continue;
		}
		const newer = (ms(theirs.at) ?? 0) > (ms(mine.at) ?? 0) ? theirs : mine;
		// Read to the end once stays read; the first time counts.
		const ends = [mine.finished, theirs.finished].filter((f): f is string => !!f).sort();
		out[book] = { page: newer.page, at: newer.at, ...(ends[0] && { finished: ends[0] }) };
	}
	return out;
}

/** The server's choice wins a tie: a phone from before this existed doesn't know when it chose. */
export function join(mine: Progress, server: Progress): Progress {
	const xp = { ...server.xp };
	for (const [source, amount] of Object.entries(mine.xp)) xp[source] = Math.max(xp[source] ?? 0, amount);
	const times = new Set(server.sittings.map((s) => ms(s.date)));
	const sittings = [...server.sittings, ...mine.sittings.filter((s) => !times.has(ms(s.date)))].sort((a, b) => ms(a.date)! - ms(b.date)!);

	const a = mine.row;
	const b = server.row;
	if (!a || !b) return { row: a ?? b, xp, sittings };
	const looks = b.character && (b.character_at ?? 0) >= (a.character_at ?? 0) ? b : a.character ? a : b;
	const walk = b.journey_start !== null && (b.journey_at ?? 0) >= (a.journey_at ?? 0) ? b : a.journey_start !== null ? a : b;
	return {
		row: {
			character: looks.character,
			character_at: looks.character_at,
			seen_level: later(a.seen_level, b.seen_level),
			journey_start: walk.journey_start,
			journeys: Math.max(a.journeys, b.journeys),
			journey_at: walk.journey_at,
			readings: joinReadings(a.readings, b.readings),
			reset_at: later(a.reset_at, b.reset_at),
		},
		xp,
		sittings,
	};
}

// ---- The phone's copy ----

function onPhone(userId: string): Progress {
	const me = useGameStore.getState().players[userId] ?? {};
	return {
		row: {
			character: me.character ?? null,
			character_at: me.characterAt ?? null,
			seen_level: me.seenLevel ?? null,
			journey_start: me.journeyStart ?? null,
			journeys: me.journeys ?? 0,
			journey_at: me.journeyAt ?? null,
			readings: useReadStore.getState().readings[userId] ?? {},
			reset_at: me.resetAt ?? null,
		},
		xp: bankOf(me),
		sittings: useCalmStore.getState().sittings[userId] ?? [],
	};
}

function keepOnPhone(userId: string, { row, xp, sittings }: Progress) {
	const before = onPhone(userId);
	const me: Player = useGameStore.getState().players[userId] ?? {};
	const today = dayNumber(new Date());
	const collected = Object.keys(xp).filter((k) => k.startsWith(`quest:${today}:`)).map((k) => k.split(":")[2]);
	const claimed = [...new Set([...(me.quests?.day === today ? me.quests.claimed : []), ...collected])];

	if (!same([before.row, before.xp], [row, xp]) || (claimed.length && !same(me.quests, { day: today, claimed }))) {
		const next: Player = {
			...me,
			character: (row?.character as Player["character"]) ?? undefined,
			characterAt: row?.character_at ?? undefined,
			seenLevel: row?.seen_level ?? undefined,
			journeyStart: row?.journey_start ?? undefined,
			journeys: row?.journeys || undefined,
			journeyAt: row?.journey_at ?? undefined,
			resetAt: row?.reset_at ?? undefined,
			bank: xp,
			bankedXp: totalOf(xp),
			quests: claimed.length ? { day: today, claimed } : undefined,
		};
		useGameStore.setState((s) => ({ players: { ...s.players, [userId]: next } }));
	}
	if (!same(before.row?.readings, row?.readings)) useReadStore.setState((s) => ({ readings: { ...s.readings, [userId]: row?.readings ?? {} } }));
	if (!same(before.sittings, sittings)) useCalmStore.setState((s) => ({ sittings: { ...s.sittings, [userId]: sittings } }));
}

/** Compares by content: the database gives keys back in its own order. */
const plain = (value: unknown): unknown => {
	if (Array.isArray(value)) return value.map(plain);
	if (value && typeof value === "object") {
		const entries = Object.entries(value).filter(([, v]) => v !== undefined);
		return entries.sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, plain(v)]);
	}
	return value;
};
const same = (a: unknown, b: unknown) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));

const EMPTY_ROW: ProgressRow = { character: null, character_at: null, seen_level: null, journey_start: null, journeys: 0, journey_at: null, readings: {}, reset_at: null };

// ---- The server's copy ----

const db = supabaseDirect as any;

/** The SQL hasn't been run: everything stays on the phone, as before. */
const isMissing = (error: any) => error?.code === "PGRST205" || error?.code === "42P01";

async function fromServer(userId: string): Promise<Progress> {
	const [row, xp, sittings] = await Promise.all([
		db.from("bloom_progress").select("*").eq("user_id", userId).maybeSingle(),
		fetchAllRows((from, to) => db.from("bloom_xp").select("source, xp").eq("user_id", userId).order("source").range(from, to)),
		fetchAllRows((from, to) => db.from("calm_sittings").select("ended_at, minutes, practice").eq("user_id", userId).order("ended_at").range(from, to)),
	]);
	const error = row.error ?? xp.error ?? sittings.error;
	if (error) throw error;
	const r = row.data;
	return {
		row: r && {
			character: r.character,
			character_at: ms(r.character_at),
			seen_level: r.seen_level,
			journey_start: r.journey_start,
			journeys: r.journeys,
			journey_at: ms(r.journey_at),
			readings: r.readings ?? {},
			reset_at: ms(r.reset_at),
		},
		xp: Object.fromEntries((xp.data ?? []).map((x) => [x.source, Number(x.xp)])),
		sittings: (sittings.data ?? []).map((s) => ({ date: new Date(s.ended_at).toISOString(), minutes: Number(s.minutes), practice: s.practice })),
	};
}

async function send(table: string, rows: object[], onConflict: string) {
	for (let i = 0; i < rows.length; i += 500) {
		const { error } = await db.from(table).upsert(rows.slice(i, i + 500), { onConflict });
		if (error) throw error;
	}
}

const toDb = (userId: string, row: ProgressRow) => ({
	...row,
	...Object.fromEntries(TIMES.map((k) => [k, row[k] === null ? null : new Date(row[k]!).toISOString()])),
	user_id: userId,
	updated_at: new Date().toISOString(),
});

// ---- Keeping them together ----

/** What the server had when last asked, plus what was sent since. */
let known: { userId: string; has: Progress } | null = null;
let askedAt = 0;

/** Sends only what the server lacks. */
async function push(userId: string) {
	if (known?.userId !== userId) return pull(userId);
	const has = known.has;
	const mine = onPhone(userId);

	const xp = Object.entries(mine.xp).filter(([source, amount]) => amount > (has.xp[source] ?? -1));
	await send("bloom_xp", xp.map(([source, amount]) => ({ user_id: userId, source, xp: amount })), "user_id,source");
	for (const [source, amount] of xp) has.xp[source] = amount;

	const times = new Set(has.sittings.map((s) => ms(s.date)));
	const sat = mine.sittings.filter((s) => !times.has(ms(s.date)));
	await send("calm_sittings", sat.map((s) => ({ user_id: userId, ended_at: s.date, minutes: s.minutes, practice: s.practice })), "user_id,ended_at");
	has.sittings = [...has.sittings, ...sat];

	if (!same(mine.row, has.row ?? EMPTY_ROW)) {
		await send("bloom_progress", [toDb(userId, mine.row!)], "user_id");
		has.row = mine.row;
	}
}

/** Reads the server's copy, joins it with the phone's, and sends back what was new here. */
async function pull(userId: string) {
	const server = await fromServer(userId);
	let mine = onPhone(userId);
	// Everything was deleted from another phone: what's here is from before that.
	const reset = server.row?.reset_at ?? 0;
	if (reset > (mine.row?.reset_at ?? 0)) mine = { row: null, xp: {}, sittings: [] };
	keepOnPhone(userId, join(mine, server));
	known = { userId, has: server };
	askedAt = Date.now();
	await push(userId);
}

const stores = [useGameStore, useCalmStore, useReadStore];
/** Before the phone's copy has been read it looks empty, which is not the same as none. */
const loaded = () =>
	Promise.all(stores.map((s) => s.persist.hasHydrated() || new Promise<void>((done) => void (s as typeof useGameStore).persist.onFinishHydration(() => done()))));

// One at a time, or a send could cross with a delete.
let line: Promise<unknown> = Promise.resolve();
function inLine<T>(work: () => Promise<T>): Promise<T> {
	const next = line.then(loaded).then(work);
	line = next.catch(() => undefined);
	return next;
}

/** Whose copy has been looked at. Until then a new phone doesn't know the real level. */
const useSettled = create<{ userId: string | null }>(() => ({ userId: null }));
export const useBloomSettled = (userId: string | undefined) => useSettled((s) => !userId || s.userId === userId);

/** True when both copies are the same afterwards. */
async function run(work: () => Promise<void>): Promise<boolean> {
	try {
		await inLine(work);
		return true;
	} catch (error: any) {
		known = null;
		if (!isMissing(error)) console.warn("Bloom progress not saved yet:", error?.message ?? error);
		return false;
	}
}

/** Mounted once: saves changes as they come, and catches up when the app opens. */
export function useBloomSync(userId: string | undefined) {
	useEffect(() => {
		if (!userId) return;
		let over = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const settle = () => void (over || useSettled.setState({ userId }));
		const after = (wait: number, work: () => Promise<void>) => {
			clearTimeout(timer);
			timer = undefined;
			const go = async () => {
				timer = undefined;
				// Offline: try again in a minute, for as long as the app is open.
				if (!(await run(work)) && !over && !timer) after(60_000, () => pull(userId));
			};
			// Straight away means without a timer: Android stops those as the app goes away.
			if (wait) timer = setTimeout(go, wait);
			else void go();
		};

		after(0, async () => {
			try {
				await pull(userId);
			} finally {
				settle();
			}
		});
		// A slow connection must not hold up the level for long.
		const slow = setTimeout(settle, 8000);

		const changed = () => after(1500, () => push(userId));
		const stops = [
			useGameStore.subscribe((s, p) => s.players[userId] !== p.players[userId] && changed()),
			useCalmStore.subscribe((s, p) => s.sittings[userId] !== p.sittings[userId] && changed()),
			useReadStore.subscribe((s, p) => s.readings[userId] !== p.readings[userId] && changed()),
		];
		const back = AppState.addEventListener("change", (state) => {
			if (state === "active" && Date.now() - askedAt > 30_000) after(0, () => pull(userId));
			// Leaving: don't wait for more changes.
			else if (state === "background" && timer && known) after(0, () => push(userId));
		});
		return () => {
			over = true;
			clearTimeout(timer);
			clearTimeout(slow);
			for (const stop of stops) stop();
			back.remove();
		};
	}, [userId]);
}

/** "Delete all cloud data". One row stays, with only the time, so other phones delete theirs too. */
export function eraseBloom(userId: string): Promise<void> {
	return inLine(async () => {
		const row = { ...EMPTY_ROW, reset_at: Date.now() };
		for (const table of ["bloom_xp", "calm_sittings"]) {
			const { error } = await db.from(table).delete().eq("user_id", userId);
			if (error && !isMissing(error)) throw error;
		}
		try {
			await send("bloom_progress", [toDb(userId, row)], "user_id");
		} catch (error) {
			if (!isMissing(error)) throw error;
		}
		await eraseLook(userId);
		known = { userId, has: { row, xp: {}, sittings: [] } };
		useGameStore.setState((s) => ({ players: { ...s.players, [userId]: { resetAt: row.reset_at } } }));
		useCalmStore.setState((s) => ({ sittings: { ...s.sittings, [userId]: [] } }));
		useReadStore.setState((s) => ({ readings: { ...s.readings, [userId]: {} } }));
	});
}
