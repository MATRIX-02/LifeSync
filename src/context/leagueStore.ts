// This week's league table. Never saved on the device: it's other people's
// data and goes stale within minutes.
import { characterById } from "@/src/constants/characters";
import { useGameProgress, useGameReady } from "@/src/hooks/useGameProgress";
import { fetchLeague, joinLeague, leaveLeague, LeagueResult, LeagueTable } from "@/src/services/leagueService";
import { useCallback, useEffect } from "react";
import { create } from "zustand";
import { useAuthStore } from "./authStore";
import { useIsBloom } from "./gameStore";
import { useHabitStore } from "./habitStoreDB";
import { useWorkoutStore } from "./workoutStoreDB";

interface LeagueState {
	userId: string | null;
	status: "loading" | "in" | "out" | "unavailable" | "error";
	table: LeagueTable | null;
	/** Name used before, to offer again. */
	lastName: string | null;
	loadedAt: number;
}

const EMPTY: LeagueState = { userId: null, status: "loading", table: null, lastName: null, loadedAt: 0 };

export const useLeagueStore = create<LeagueState>(() => EMPTY);

const apply = (userId: string, result: LeagueResult) => {
	// Signed out or switched account while the request was running.
	if (useLeagueStore.getState().userId !== userId || result.status === "bad-name") return;
	if (result.status === "error") {
		// Keep the table that's on screen; only a first load shows the error.
		useLeagueStore.setState((s) => (s.table ? {} : { status: "error" }));
		return;
	}
	useLeagueStore.setState({
		status: result.status,
		table: result.status === "in" ? result.table : null,
		lastName: result.status === "out" ? result.name : null,
		loadedAt: Date.now(),
	});
};

/** League actions for the signed-in user. */
export function useLeagueActions() {
	const userId = useAuthStore((s) => s.user?.id);
	const { character, stage } = useGameProgress();
	const look = characterById(character.id).id;
	const stageId = stage.id;

	const refresh = useCallback(async () => {
		if (!userId) return;
		if (useLeagueStore.getState().userId !== userId) useLeagueStore.setState({ ...EMPTY, userId });
		apply(userId, await fetchLeague({ look, stage: stageId }));
	}, [userId, look, stageId]);

	const join = useCallback(
		async (name: string) => {
			if (!userId) return "error" as const;
			const result = await joinLeague(name, { look, stage: stageId });
			apply(userId, result);
			return result.status;
		},
		[userId, look, stageId],
	);

	const leave = useCallback(async () => {
		const done = await leaveLeague();
		if (done) await refresh();
		return done;
	}, [refresh]);

	return { refresh, join, leave };
}

/**
 * Keeps the table fresh: on open, when the user's look changes, and shortly
 * after something that earns points. Mounted once in the root layout, as its
 * own component so a tick doesn't re-render the whole layout.
 */
export function LeagueSync() {
	const enabled = useIsBloom();
	const userId = useAuthStore((s) => s.user?.id);
	const ready = useGameReady();
	const logs = useHabitStore((s) => s.logs);
	const workouts = useWorkoutStore((s) => s.workoutSessions);
	const { refresh } = useLeagueActions();

	useEffect(() => {
		if (!userId) useLeagueStore.setState(EMPTY);
	}, [userId]);

	useEffect(() => {
		if (!enabled || !userId || !ready) return;
		const { status, userId: loadedFor } = useLeagueStore.getState();
		const first = loadedFor !== userId;
		// Not a player: nothing changes until they join.
		if (!first && status !== "in" && status !== "error") return;
		// A short wait lets several quick ticks share one request.
		const timer = setTimeout(refresh, first ? 0 : 2500);
		return () => clearTimeout(timer);
	}, [enabled, userId, ready, logs, workouts, refresh]);

	return null;
}
