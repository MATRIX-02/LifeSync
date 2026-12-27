// Background sound and the bowl. Fails silently: a sitting works without either.
import { SoundId, SOUNDS } from "@/src/data/calm";
import { Audio } from "expo-av";

let loop: Audio.Sound | null = null;
let turn = 0;

const prepare = () => Audio.setAudioModeAsync({ playsInSilentModeIOS: true, shouldDuckAndroid: true, staysActiveInBackground: false });

/** Fades, so nothing starts or stops with a click. */
async function fade(sound: Audio.Sound, from: number, to: number, ms: number) {
	const steps = 12;
	for (let i = 1; i <= steps; i++) {
		await sound.setVolumeAsync(from + ((to - from) * i) / steps);
		await new Promise((r) => setTimeout(r, ms / steps));
	}
}

export async function playLoop(id: SoundId) {
	const mine = ++turn;
	const old = loop;
	loop = null;
	if (old) void fade(old, 0.7, 0, 500).catch(() => {}).then(() => old.unloadAsync()).catch(() => {});
	const file = SOUNDS.find((s) => s.id === id)?.file;
	if (!file) return;
	try {
		await prepare();
		const { sound } = await Audio.Sound.createAsync(file, { isLooping: true, volume: 0, shouldPlay: true });
		// Something newer was asked for while this one loaded.
		if (mine !== turn) return void sound.unloadAsync();
		loop = sound;
		await fade(sound, 0, 0.7, 1500);
	} catch (e) {
		console.warn("Calm sound unavailable:", e);
	}
}

export const stopLoop = () => playLoop("none");
export const pauseLoop = () => void loop?.pauseAsync().catch(() => {});
export const resumeLoop = () => void loop?.playAsync().catch(() => {});

export async function bowl() {
	try {
		await prepare();
		const { sound } = await Audio.Sound.createAsync(require("@/assets/sounds/calm/bowl.m4a"), { shouldPlay: true, volume: 0.9 });
		sound.setOnPlaybackStatusUpdate((s) => {
			if (s.isLoaded && s.didJustFinish) void sound.unloadAsync();
		});
	} catch (e) {
		console.warn("Bowl unavailable:", e);
	}
}
