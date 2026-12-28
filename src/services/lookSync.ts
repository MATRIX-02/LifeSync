// Remembers how the app looks (design, theme, accent, text size) with the account.
// Column: scripts/bloom-look.sql. A phone that has never chosen takes over what the
// account has; one that has keeps its own, so a tablet can look different. What was
// changed last is what the next new phone gets.
import { supabaseDirect } from "@/src/config/supabase";
import { TEXT_SIZES, TextSizeId, useDisplayPrefsStore } from "@/src/context/displayPrefsStore";
import { AppDesign, useGameStore } from "@/src/context/gameStore";
import { isThemeMode, ThemeMode, useTheme } from "@/src/context/themeContext";
import { useEffect, useRef } from "react";
import { create } from "zustand";

interface Look {
	design?: AppDesign;
	theme?: ThemeMode;
	accent?: string | null;
	text?: TextSizeId;
}

const db = supabaseDirect as any;
/** The table or the column isn't there: the SQL hasn't been run. */
const MISSING = ["PGRST205", "PGRST204", "42P01", "42703"];

/** Whose look has been asked for. Until then a new phone doesn't know whether to ask. */
const useAsked = create<{ userId: string | null }>(() => ({ userId: null }));
export const useLookKnown = (userId: string | undefined) => useAsked((s) => !userId || s.userId === userId);

async function read(userId: string): Promise<{ look: Look | null; character: string | null; canSave: boolean }> {
	const ask = (columns: string) => db.from("bloom_progress").select(columns).eq("user_id", userId).maybeSingle();
	const { data, error } = await ask("look, character");
	if (!error) return { look: data?.look ?? null, character: data?.character ?? null, canSave: true };
	if (!MISSING.includes(error.code)) throw error;
	// Without the column the character still says that Bloom was chosen.
	return { look: null, character: (await ask("character")).data?.character ?? null, canSave: false };
}

/** Mounted once, inside the theme. */
export function useLookSync(userId: string | undefined) {
	const { themeMode, setThemeMode } = useTheme();
	const design = useGameStore((s) => s.design);
	const accent = useDisplayPrefsStore((s) => s.accentColor);
	const text = useDisplayPrefsStore((s) => s.textSize);
	const now: Look = { design: design ?? undefined, theme: themeMode, accent, text };
	const mine = JSON.stringify(now);
	const latest = useRef({ mine, setThemeMode });
	latest.current = { mine, setThemeMode };
	/** What the account has, as text. Null: not known, so nothing is sent. */
	const saved = useRef<string | null>(null);

	useEffect(() => {
		saved.current = null;
		if (!userId) return;
		let over = false;
		const known = () => void (over || useAsked.setState({ userId }));
		// A slow connection must not hold up a first start for long.
		const slow = setTimeout(known, 8000);
		(async () => {
			try {
				const { look, character, canSave } = await read(userId);
				if (over) return;
				if (useGameStore.getState().design === null) {
					const theirs = look?.design ?? (character ? "bloom" : null);
					if (look?.theme && isThemeMode(look.theme)) latest.current.setThemeMode(look.theme);
					if (look?.accent) useDisplayPrefsStore.setState({ accentColor: look.accent });
					if (TEXT_SIZES.some((t) => t.id === look?.text)) useDisplayPrefsStore.setState({ textSize: look!.text });
					if (theirs === "bloom" || theirs === "classic") useGameStore.getState().setDesign(theirs);
				}
				// The first phone with something to save sends it; after that, only changes go up.
				if (canSave) saved.current = look ? latest.current.mine : "";
			} catch (error: any) {
				console.warn("The saved look couldn't be read:", error?.message ?? error);
			}
			known();
		})();
		return () => {
			over = true;
			clearTimeout(slow);
		};
	}, [userId]);

	const asked = useLookKnown(userId);
	useEffect(() => {
		if (!userId || !asked || !design || saved.current === null || saved.current === mine) return;
		// Trying out a few colours is one change.
		const timer = setTimeout(async () => {
			const { error } = await db.from("bloom_progress").upsert({ user_id: userId, look: JSON.parse(mine) }, { onConflict: "user_id" });
			if (error) console.warn("The look isn't saved yet:", error.message);
			else saved.current = mine;
		}, 1500);
		return () => clearTimeout(timer);
	}, [userId, asked, design, mine]);
}

/** Part of "Delete all cloud data". */
export async function eraseLook(userId: string): Promise<void> {
	const { error } = await db.from("bloom_progress").update({ look: null }).eq("user_id", userId);
	if (error && !MISSING.includes(error.code)) throw error;
}
