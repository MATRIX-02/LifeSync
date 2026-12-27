/**
 * Weekly leagues. The server works out every score from saved activity
 * (scripts/leagues.sql); the app only asks for the table.
 */
import { supabaseDirect } from "@/src/config/supabase";

export const TIERS = ["Bronze", "Silver", "Gold", "Platinum", "Emerald", "Diamond", "Master", "Legend"] as const;

export interface LeagueMember {
	place: number;
	name: string;
	look: string;
	stage: number;
	tier: number;
	points: number;
	me: boolean;
}

export interface LeagueTable {
	name: string;
	tier: number;
	endsAt: string;
	/** How many places move up and down when the week ends. */
	up: number;
	down: number;
	members: LeagueMember[];
	last: { place: number; size: number; points: number; outcome: "up" | "stay" | "down"; tier: number } | null;
}

/** `unavailable`: the SQL hasn't been run on this Supabase project yet. */
export type LeagueResult =
	| { status: "in"; table: LeagueTable }
	| { status: "out"; name: string | null }
	| { status: "unavailable" }
	| { status: "bad-name" }
	| { status: "error" };

interface Me {
	look: string;
	stage: number;
}

const timeZone = () => {
	try {
		return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
	} catch {
		return null;
	}
};

// supabaseDirect, not supabase: a join or leave made offline must fail and say
// so, not be queued and happen by itself later.
async function call(fn: string, args: Record<string, unknown>): Promise<LeagueResult> {
	try {
		const { data, error } = await (supabaseDirect as any).rpc(fn, args);
		if (error) {
			if (error.code === "PGRST202") return { status: "unavailable" };
			if (error.code === "22023") return { status: "bad-name" };
			console.warn("League request failed:", error.message);
			return { status: "error" };
		}
		if (!data?.joined) return { status: "out", name: data?.name ?? null };
		return { status: "in", table: data as LeagueTable };
	} catch {
		return { status: "error" };
	}
}

export const fetchLeague = (me: Me) =>
	call("league_state", { p_look: me.look, p_stage: me.stage, p_tz: timeZone() });

export const joinLeague = (name: string, me: Me) =>
	call("league_join", { p_name: name, p_look: me.look, p_stage: me.stage, p_tz: timeZone() });

/** Leaves this week's group. `forget` also erases the saved name and tier. */
export async function leaveLeague(forget = false): Promise<boolean> {
	const { error } = await (supabaseDirect as any).rpc("league_leave", { p_forget: forget });
	// Nothing to leave when leagues were never set up.
	return !error || error.code === "PGRST202";
}
