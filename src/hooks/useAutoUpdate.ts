import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Updates from "expo-updates";
import { useEffect, useRef, useState } from "react";
import { AppState, Keyboard } from "react-native";
import { RESTART_COVER } from "../components/OpeningScreen";
import { useWorkoutStore } from "../context/workoutStoreDB";
import { getUpdateDownload } from "../services/appUpdateService";

const CHECK_EVERY = 60 * 60 * 1000;
/** Away this long, being back on the first page is no surprise. */
const LONG_AWAY = 30 * 60 * 1000;
const TRIED_KEY = "lifesync_auto_update_tried";

let holds = 0;
let typed = false;

/** While the calling component is on screen, the app won't switch versions. */
export function useHoldUpdate() {
	useEffect(() => {
		holds++;
		return () => {
			holds--;
		};
	}, []);
}

const busy = () =>
	holds > 0 ||
	typed ||
	!!useWorkoutStore.getState().currentSession ||
	getUpdateDownload().state === "downloading";

/** False if the app stays as it is. When it works, this code is gone. */
async function switchTo(id: string | undefined): Promise<boolean> {
	try {
		// Once per update: a version that fails to start must not loop.
		if (!id || (await AsyncStorage.getItem(TRIED_KEY)) === id) return false;
		await AsyncStorage.setItem(TRIED_KEY, id);
		await Updates.reloadAsync({ reloadScreenOptions: RESTART_COVER });
		await new Promise((resolve) => setTimeout(resolve, 5000));
	} catch {
		// Stays on this version; the next fresh start picks the new one up.
	}
	return false;
}

/**
 * Gets over-the-air updates and switches to them.
 *
 * expo-updates only looks when the process starts, and the payment listener
 * keeps the process alive for days, even after the app is swiped away. So this
 * also looks whenever the app comes to the front, at most once an hour.
 *
 * It switches when nothing can be lost: when the app is opened after being
 * swiped away (true is returned, keep the opening screen), or on coming back after half
 * an hour. Never on leaving the app, because picking a photo, signing in with
 * Google and paying by UPI all leave it too.
 */
export function useAutoUpdate(): boolean {
	const updates = Updates.useUpdates();
	const now = useRef(updates);
	now.current = updates;
	const [switching, setSwitching] = useState(() => updates.isUpdatePending && !busy());

	useEffect(() => {
		if (!switching) return;
		void switchTo(now.current.downloadedUpdate?.updateId).then(() => setSwitching(false));
	}, [switching]);

	useEffect(() => {
		if (__DEV__ || !Updates.isEnabled) return;

		const look = async () => {
			const u = now.current;
			if (u.isStartupProcedureRunning || u.isChecking || u.isDownloading || u.isUpdatePending) return;
			const last = u.lastCheckForUpdateTimeSinceRestart?.getTime() ?? 0;
			if (Date.now() - last < CHECK_EVERY) return;
			try {
				if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
			} catch {
				// Offline. The next return tries again.
			}
		};

		let leftAt = 0;
		const app = AppState.addEventListener("change", (state) => {
			if (state === "background") leftAt = Date.now();
			if (state !== "active" || !leftAt) return;
			const away = Date.now() - leftAt;
			leftAt = 0;
			if (now.current.isUpdatePending && away >= LONG_AWAY && !busy()) {
				void switchTo(now.current.downloadedUpdate?.updateId);
			} else void look();
			typed = false;
		});
		const keys = Keyboard.addListener("keyboardDidShow", () => {
			typed = true;
		});
		void look();
		return () => {
			app.remove();
			keys.remove();
			// The screens are gone, and what was typed with them.
			typed = false;
		};
	}, []);

	return switching;
}
