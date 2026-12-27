import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { SCENES } from "@/src/constants/scenes";
import { useCalmStore, useSittings } from "@/src/context/calmStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { lengthOf, phaseAt, Practice, SOUNDS } from "@/src/data/calm";
import { useHoldUpdate } from "@/src/hooks/useAutoUpdate";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { calmXp, dayNumber } from "@/src/services/game/xp";
import { tick } from "@/src/utils/haptic";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useKeepAwake } from "expo-keep-awake";
import React, { useEffect, useRef, useState } from "react";
import { AppState, Dimensions, Image, Modal, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, ReduceMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { bowl, pauseLoop, playLoop, resumeLoop, stopLoop } from "./sound";
import { OpenLotus, Ripples } from "./Ripples";

const LEAD_IN = 4;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** One sitting, full screen, from the first bowl to the last. */
export function Sitting({ practice, minutes, onClose }: { practice: Practice; minutes: number; onClose: () => void }) {
	// The page frame zeroes the insets for its screens, and a modal's own arrive late.
	const insets = initialWindowMetrics?.insets ?? { top: 24, bottom: 0 };
	const { width, height } = Dimensions.get("screen");
	const [finished, setFinished] = useState<number | null>(null);
	return (
		<Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
			<StatusBar barStyle="light-content" />
			<View style={{ height, backgroundColor: "#070B1C" }}>
				<Image source={SCENES[practice.scene]} resizeMode="cover" style={{ position: "absolute", width, height }} />
				<View style={[StyleSheet.absoluteFill, { backgroundColor: "#070B1C", opacity: 0.62 }]} />
				<View style={{ flex: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }}>
					{finished === null ? (
						<Running practice={practice} minutes={minutes} onEnd={(done) => (done >= 1 ? setFinished(done) : onClose())} />
					) : (
						<Finished practice={practice} minutes={finished} onClose={onClose} />
					)}
				</View>
			</View>
		</Modal>
	);
}

function Running({ practice, minutes, onEnd }: { practice: Practice; minutes: number; onEnd: (minutes: number) => void }) {
	useKeepAwake();
	useHoldUpdate();
	const { width } = useWindowDimensions();
	const { userId } = useGameProgress();
	const { sound, setSound, add } = useCalmStore();
	const total = lengthOf(practice, minutes);
	const size = Math.min(width - 72, 320);

	// Counted from the clock, so a locked phone or a phone call can't stretch it.
	const banked = useRef(-LEAD_IN);
	const since = useRef<number | null>(Date.now());
	const read = () => banked.current + (since.current ? (Date.now() - since.current) / 1000 : 0);
	const [now, setNow] = useState(-LEAD_IN);
	const paused = since.current === null;
	const over = useRef(false);

	const save = (seconds: number) => {
		over.current = true;
		const done = Math.min(minutes, Math.round(seconds / 60 - (seconds >= total ? 0 : 0.5)));
		if (done >= 1) add(userId, { date: new Date().toISOString(), minutes: done, practice: practice.id });
		return done;
	};
	const end = (seconds: number) => {
		if (over.current) return;
		void stopLoop();
		if (seconds >= total) {
			void bowl();
			tick(60);
		}
		onEnd(save(seconds));
	};
	const endRef = useRef(end);
	endRef.current = end;
	const saveRef = useRef(save);
	saveRef.current = save;

	useEffect(() => {
		void playLoop(sound);
		const timer = setInterval(() => {
			const s = read();
			setNow(s);
			if (s >= total) endRef.current(s);
		}, 200);
		return () => {
			clearInterval(timer);
			void stopLoop();
			// Left by the back button, a widget or a notification: the minutes still count.
			if (!over.current) saveRef.current(read());
		};
		// The sound is changed by its own button after this.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [total]);

	const begun = now >= 0;
	useEffect(() => {
		if (begun) void bowl();
	}, [begun]);

	const open = useSharedValue(practice.breath ? 0 : 0.5);
	const breath = practice.breath && begun ? phaseAt(practice.breath, now) : null;
	const step = breath?.index ?? -1;
	const line = practice.lines && begun ? Math.min(practice.lines.length - 1, Math.floor((now / total) * practice.lines.length)) : -1;

	// The lotus is the instruction here, so it moves even with reduced motion on.
	useEffect(() => {
		if (paused) return cancelAnimation(open);
		if (!practice.breath) {
			open.value = withRepeat(withTiming(0.72, { duration: 5500, easing: Easing.inOut(Easing.sin) }), -1, true);
			return;
		}
		if (step < 0) return;
		const { phase, left } = phaseAt(practice.breath, Math.max(0, read()));
		open.value = withTiming(phase.open, { duration: left * 1000, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never });
	}, [open, paused, practice.breath, step]);
	useEffect(() => {
		if (step >= 0 || line > 0) tick(practice.lines ? 40 : 18);
	}, [line, practice.lines, step]);

	const pause = () => {
		if (since.current) {
			banked.current = read();
			since.current = null;
			pauseLoop();
		} else {
			since.current = Date.now();
			resumeLoop();
		}
		setNow(read());
	};
	useEffect(() => {
		// The loop stops with the app; the clock doesn't.
		const sub = AppState.addEventListener("change", (s) => s === "active" && since.current && resumeLoop());
		return () => sub.remove();
	}, []);

	const word = !begun ? "Get comfortable" : paused ? "Paused" : breath ? breath.phase.word : line >= 0 ? practice.lines![line] : "Just sit";
	const next = SOUNDS[(SOUNDS.findIndex((s) => s.id === sound) + 1) % SOUNDS.length];
	const current = SOUNDS.find((s) => s.id === sound)!;

	return (
		<>
			<View style={styles.top}>
				<Text style={styles.name}>{practice.name}</Text>
				<Pressable
					onPress={() => {
						setSound(next.id);
						if (!paused) void playLoop(next.id);
					}}
					hitSlop={10}
					style={styles.sound}
					accessibilityRole="button"
					accessibilityLabel={`Sound: ${current.label}. Change to ${next.label}`}
				>
					<Ionicons name={current.icon} size={19} color="#FFFFFF" />
					<Text style={{ fontSize: 15, color: "#FFFFFF" }}>{current.label}</Text>
				</Pressable>
			</View>

			<View style={styles.middle}>
				<View style={{ position: "absolute" }}>
					<Ripples size={width * 1.15} color="#FFFFFF" running={!paused} />
				</View>
				<OpenLotus size={size} open={open} />
			</View>

			<View style={styles.words}>
				<Animated.View key={word} entering={FadeIn.duration(practice.lines ? 900 : 260)} exiting={FadeOut.duration(160)} style={styles.word}>
					<Text style={[styles.say, practice.lines && begun && !paused && styles.sayLong]} accessibilityLiveRegion="polite">
						{word}
					</Text>
					{breath && !paused && <Text style={styles.count}>{Math.ceil(breath.left)}</Text>}
				</Animated.View>
			</View>

			<View style={styles.foot}>
				<Text style={styles.left}>{begun ? `${clock(Math.max(0, total - now))} left` : `${minutes} minutes`}</Text>
				<View style={{ alignSelf: "stretch", flexDirection: "row", gap: 12, marginTop: 14 }}>
					<View style={{ flex: 1 }}>
						<PressableScale onPress={() => end(Math.max(0, read()))} style={styles.button} accessibilityRole="button" accessibilityLabel="End this sitting">
							<Ionicons name="stop" size={18} color="#FFFFFF" />
							<Text style={styles.buttonText}>End</Text>
						</PressableScale>
					</View>
					<View style={{ flex: 1 }}>
						<PressableScale onPress={pause} style={[styles.button, { backgroundColor: "#FFFFFF" }]} accessibilityRole="button">
							<Ionicons name={paused ? "play" : "pause"} size={18} color="#10152B" />
							<Text style={[styles.buttonText, { color: "#10152B" }]}>{paused ? "Go on" : "Pause"}</Text>
						</PressableScale>
					</View>
				</View>
			</View>
		</>
	);
}

/** A habit this sitting could tick off. */
const FITS = /medit|breath|mindful|calm|dhyan/i;

function Finished({ practice, minutes, onClose }: { practice: Practice; minutes: number; onClose: () => void }) {
	const { userId, perHabit } = useGameProgress();
	const sittings = useSittings(userId);
	const habits = useHabitStore((s) => s.habits);
	const toggle = useHabitStore((s) => s.toggleHabitForDate);
	const open = useSharedValue(0.3);
	useEffect(() => {
		open.value = withTiming(1, { duration: 2400, easing: Easing.out(Easing.cubic) });
	}, [open]);
	const today = dayNumber(new Date());
	const all = sittings.filter((s) => dayNumber(s.date) === today).reduce((n, s) => n + s.minutes, 0);
	const earned = calmXp(all) - calmXp(all - minutes);
	const habit = habits.find((h) => {
		const t = perHabit.get(h.id);
		return !h.isArchived && FITS.test(h.name) && !!t && t.target > 0 && t.done < t.target;
	});
	return (
		<>
			<View style={styles.middle}>
				<View style={{ position: "absolute" }}>
					<Ripples size={420} color="#FFFFFF" />
				</View>
				<OpenLotus size={230} open={open} />
			</View>
			<View style={{ alignItems: "center", paddingHorizontal: 28 }}>
				<Text style={styles.big}>
					{minutes} quiet {minutes === 1 ? "minute" : "minutes"}
				</Text>
				<Text style={styles.sub}>
					{earned > 0 ? `+${earned} XP. ` : ""}
					{all > minutes ? `${all} minutes today` : practice.id === "night" ? "Sleep well" : "Take it slowly from here"}
				</Text>
			</View>
			<View style={{ paddingHorizontal: 24, gap: 12, marginTop: 34 }}>
				{habit && (
					<PressableScale
						onPress={() => {
							void toggle(habit.id, new Date());
							onClose();
						}}
						style={[styles.wide, { backgroundColor: "#FFFFFF" }]}
						accessibilityRole="button"
					>
						<Text style={[styles.buttonText, { color: "#10152B" }]} numberOfLines={1}>
							Tick “{habit.name}” too
						</Text>
					</PressableScale>
				)}
				<PressableScale onPress={onClose} style={[styles.wide, !habit && { backgroundColor: "#FFFFFF" }]} accessibilityRole="button">
					<Text style={[styles.buttonText, !habit && { color: "#10152B" }]}>Done</Text>
				</PressableScale>
			</View>
		</>
	);
}

const styles = StyleSheet.create({
	top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, minHeight: 44 },
	name: { fontSize: 17, fontWeight: "700", color: "#FFFFFF" },
	sound: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 40 },
	middle: { flex: 1, alignItems: "center", justifyContent: "center" },
	words: { height: 132, paddingHorizontal: 30 },
	word: { position: "absolute", left: 30, right: 30, alignItems: "center" },
	say: { fontFamily: BLOOM_DISPLAY, fontSize: 30, lineHeight: 37, letterSpacing: -0.6, color: "#FFFFFF", textAlign: "center" },
	sayLong: { fontFamily: "BloomSans-SemiBold", fontSize: 22, lineHeight: 31, letterSpacing: -0.2 },
	count: { fontSize: 24, fontWeight: "600", color: "#FFFFFF", opacity: 0.85, marginTop: 4, fontVariant: ["tabular-nums"] },
	foot: { alignItems: "center", paddingHorizontal: 24 },
	left: { fontSize: 16, color: "#FFFFFF", opacity: 0.9, fontVariant: ["tabular-nums"] },
	button: { height: 54, borderRadius: 27, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#FFFFFF2E" },
	wide: { height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, backgroundColor: "#FFFFFF2E" },
	buttonText: { fontSize: 17, fontWeight: "700", color: "#FFFFFF" },
	big: { fontFamily: BLOOM_DISPLAY, fontSize: 33, lineHeight: 40, letterSpacing: -0.8, color: "#FFFFFF", textAlign: "center" },
	sub: { fontSize: 17, lineHeight: 24, color: "#FFFFFF", opacity: 0.92, textAlign: "center", marginTop: 4 },
});
