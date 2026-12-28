// Plays a reminder or alarm tone to hear it. Only plays: no notification.
import LifeSyncNotifications from "@/modules/lifesync-notifications";
import { getSound, SoundKind, SYSTEM_SOUND_ID } from "@/src/constants/notificationSounds";
import { ALARM_CHANNEL_ID, REMINDER_CHANNEL_ID } from "@/src/services/notificationService";
import { Audio } from "expo-av";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

/** iPhone doesn't let an app play the phone's own tone. */
export const canPreview = (id: string) => (id === SYSTEM_SOUND_ID ? Platform.OS === "android" : !!getSound(id));

async function playOnIphone(asset: number, onSound: (sound: Audio.Sound) => void) {
	await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
	const { sound } = await Audio.Sound.createAsync(asset);
	onSound(sound);
	await new Promise<void>((done) => {
		// Unloading it (stop) also ends the wait.
		sound.setOnPlaybackStatusUpdate((s) => (!s.isLoaded || s.didJustFinish) && done());
		void sound.playAsync().catch(() => done());
	});
	await sound.unloadAsync().catch(() => undefined);
}

export function useTonePreview() {
	const [playing, setPlaying] = useState<string | null>(null);
	const turn = useRef(0);
	const loaded = useRef<Audio.Sound | null>(null);

	const quiet = useCallback(() => {
		turn.current++;
		void loaded.current?.unloadAsync().catch(() => undefined);
		loaded.current = null;
		if (Platform.OS === "android") void LifeSyncNotifications?.stopTone();
	}, []);
	const stop = useCallback(() => {
		quiet();
		setPlaying(null);
	}, [quiet]);

	const play = useCallback(
		async (id: string, kind: SoundKind) => {
			quiet();
			const mine = turn.current;
			if (!canPreview(id)) return setPlaying(null);
			setPlaying(id);
			const tone = getSound(id);
			try {
				if (Platform.OS === "android") {
					await LifeSyncNotifications?.playTone(tone?.file ?? null, kind === "alarm" ? ALARM_CHANNEL_ID : REMINDER_CHANNEL_ID, kind === "alarm");
				} else if (tone) {
					await playOnIphone(tone.asset, (sound) => {
						if (turn.current === mine) loaded.current = sound;
						else void sound.unloadAsync();
					});
				}
			} catch (error) {
				console.warn("Couldn't play the tone:", error);
			}
			if (turn.current === mine) setPlaying(null);
		},
		[quiet],
	);

	// Nothing plays on behind a closed page or app.
	useEffect(() => {
		const away = AppState.addEventListener("change", (state) => state === "background" && stop());
		return () => {
			away.remove();
			quiet();
		};
	}, [quiet, stop]);

	return { playing, play, stop };
}
