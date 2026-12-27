import { NotificationSound, previewDurationMs, SoundKind, soundsFor, SYSTEM_SOUND_ID } from "@/src/constants/notificationSounds";
import { useSoundPrefsStore } from "@/src/context/soundPrefsStore";
import { useColors } from "@/src/context/themeContext";
import { NotificationService } from "@/src/services/notificationService";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Head } from "../train/BloomTrain";
import { Choice, Line, Note, Page, Toggle } from "./parts";
import { useAllowed } from "./status";

/** Whether the phone may remind you, and what it sounds like. */
export function RemindersPage({ onBack, onSound }: { onBack: () => void; onSound: (kind: SoundKind, id: string) => void }) {
	const [allowed, setAllowed] = useAllowed();
	const [kind, setKind] = useState<SoundKind>("reminder");
	const [all, setAll] = useState(false);
	const prefs = useSoundPrefsStore();
	const chosen = kind === "alarm" ? prefs.defaultAlarmSound : prefs.defaultReminderSound;

	const [playing, setPlaying] = useState<string | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	// Through a real notification, so it is as loud as the reminder will be.
	const play = (id: string) => {
		clearTimeout(timer.current);
		setPlaying(id);
		void NotificationService.previewTone(id, kind);
		timer.current = setTimeout(() => setPlaying(null), previewDurationMs(id));
	};

	// Only the phone can take the permission back, so off leads to its settings.
	const toggle = async (on: boolean) => {
		if (on && (await NotificationService.requestPermissions())) return setAllowed(true);
		void Linking.openSettings();
	};

	const tones = soundsFor(kind);
	const shown = all ? tones : tones.filter((t) => t.kind === kind || t.id === chosen);

	return (
		<Page title="Reminders" onBack={onBack}>
			<Toggle
				label="Reminders on this phone"
				hint={allowed === false ? "Your phone is blocking them" : "Habits, bills, water and timers"}
				icon="notifications-outline"
				value={allowed !== false}
				onChange={toggle}
			/>
			{allowed === false ? (
				<Note>Habits keep their reminder times. They start again as soon as you turn this on.</Note>
			) : (
				<>
					<Head text="Sound" />
					<Choice<SoundKind>
						items={[
							{ key: "reminder", label: "Reminders" },
							{ key: "alarm", label: "Alarms" },
						]}
						value={kind}
						onChange={(k) => {
							setKind(k);
							setAll(false);
						}}
					/>
					<Tone label="Your phone's sound" on={chosen === SYSTEM_SOUND_ID} playing={playing === SYSTEM_SOUND_ID} onPick={() => onSound(kind, SYSTEM_SOUND_ID)} onPlay={() => play(SYSTEM_SOUND_ID)} />
					{shown.map((t: NotificationSound) => (
						<Tone key={t.id} label={t.label} on={chosen === t.id} playing={playing === t.id} onPick={() => onSound(kind, t.id)} onPlay={() => play(t.id)} />
					))}
					{!all && shown.length < tones.length && <Line label="More sounds" icon="add-outline" onPress={() => setAll(true)} />}
					<Note>A habit with its own sound keeps it.</Note>
					{Platform.OS === "android" && (
						<Line
							label="Vibration and ringtones"
							hint="In your phone's settings for LifeSync"
							icon="phone-portrait-outline"
							onPress={() => void NotificationService.openChannelSettings(kind)}
							right={<OpenOut />}
						/>
					)}
				</>
			)}
		</Page>
	);
}

function OpenOut() {
	const theme = useColors();
	return <Ionicons name="open-outline" size={18} color={theme.textMuted} />;
}

function Tone({ label, on, playing, onPick, onPlay }: { label: string; on: boolean; playing: boolean; onPick: () => void; onPlay: () => void }) {
	const theme = useColors();
	return (
		<View style={styles.tone}>
			<Pressable onPress={onPick} style={styles.pick} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label}>
				<View style={[styles.dot, { borderColor: on ? theme.primary : theme.textMuted }]}>{on && <View style={[styles.full, { backgroundColor: theme.primary }]} />}</View>
				<Text style={{ fontSize: 16, fontWeight: on ? "700" : "500", color: theme.text }}>{label}</Text>
			</Pressable>
			<Pressable onPress={onPlay} style={styles.play} accessibilityRole="button" accessibilityLabel={`Play ${label}`}>
				<Ionicons name={playing ? "volume-high" : "play"} size={20} color={playing ? theme.primary : theme.textSecondary} />
			</Pressable>
		</View>
	);
}

const styles = StyleSheet.create({
	tone: { flexDirection: "row", alignItems: "center", paddingRight: 8 },
	pick: { flex: 1, flexDirection: "row", alignItems: "center", gap: 15, minHeight: 50, paddingLeft: 20 },
	dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
	full: { width: 11, height: 11, borderRadius: 6 },
	play: { width: 52, height: 50, alignItems: "center", justifyContent: "center" },
});
