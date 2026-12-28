import { useTheme, THEMES } from "@/src/context/themeContext";
import { TEXT_SIZES, useDisplayPrefsStore } from "@/src/context/displayPrefsStore";
import { ModuleType, useModuleStore } from "@/src/context/moduleContext";
import { getQueueState, QueueState, subscribe } from "@/src/services/writeQueue";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

export const MODULES: Record<ModuleType, { label: string; icon: string; what: string }> = {
	habits: { label: "Habits", icon: "leaf", what: "Daily habits and reminders" },
	workout: { label: "Fitness", icon: "barbell", what: "Workouts, body and food" },
	finance: { label: "Money", icon: "wallet", what: "Accounts, spending and plans" },
};

/** Whether the phone lets LifeSync notify. Read again whenever the app comes back. */
export function useAllowed() {
	const [allowed, setAllowed] = useState<boolean | null>(null);
	/** Never asked yet, as opposed to refused. */
	const [unasked, setUnasked] = useState(false);
	useEffect(() => {
		let gone = false;
		const read = () => void Notifications.getPermissionsAsync().then(
				(p) => {
					if (gone) return;
					setAllowed(p.granted);
					setUnasked(p.status === "undetermined");
				},
				() => {},
			);
		read();
		const sub = AppState.addEventListener("change", (s) => s === "active" && read());
		return () => {
			gone = true;
			sub.remove();
		};
	}, []);
	return [allowed, setAllowed, unasked] as const;
}

/** What hasn't reached the account yet. */
export function useQueue(): QueueState {
	const [queue, setQueue] = useState<QueueState>(getQueueState);
	useEffect(() => {
		const stop = subscribe(setQueue);
		return () => void stop();
	}, []);
	return queue;
}

const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

export const savedLine = (queue: QueueState, signedIn: boolean): { text: string; bad: boolean } =>
	!signedIn
		? { text: "You're not signed in", bad: true }
		: queue.failed
			? { text: `${changes(queue.failed)} couldn't be saved`, bad: true }
			: queue.pending
				? { text: `${changes(queue.pending)} waiting for a connection`, bad: true }
				: { text: "Everything is saved", bad: false };

/** Light themes are named after the dark one. */
export const shortName = (name: string) => name.replace(/ (Light|Dark)$/, "");

export function useLookLine() {
	const { themeMode, isDark } = useTheme();
	const { textSize, accentColor } = useDisplayPrefsStore();
	const name = themeMode === "system" ? "Matches your phone" : `${shortName(THEMES.find((t) => t.id === themeMode)?.name ?? "")}, ${isDark ? "dark" : "light"}`;
	return [name, accentColor && "own colour", textSize !== "default" && `${TEXT_SIZES.find((t) => t.id === textSize)?.label.toLowerCase()} text`].filter(Boolean).join(", ");
}

/** The switched-on modules, in the order of the bar. */
export function useOnModules() {
	const enabled = useModuleStore((s) => s.enabledModules);
	const order = useModuleStore((s) => s.moduleOrder);
	return order.filter((m) => enabled.includes(m));
}
