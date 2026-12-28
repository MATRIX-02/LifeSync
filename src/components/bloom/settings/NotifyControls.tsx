import { NotifyPrefs, Picture, Tone, useNotifyPrefs } from "@/src/context/notifyPrefsStore";
import { useColors } from "@/src/context/themeContext";
import { words } from "@/src/services/notificationLook";
import { NotificationService } from "@/src/services/notificationService";
import { changeNotifyPrefs } from "@/src/services/notifyPrefs";
import DateTimePicker from "@react-native-community/datetimepicker";
import React, { useState } from "react";
import { Platform, StyleSheet, Text } from "react-native";
import { Head } from "../train/BloomTrain";
import { Choice, Line, Note, Toggle } from "./parts";

const IPHONE = Platform.OS === "ios";
const change = (c: Partial<NotifyPrefs>) => void changeNotifyPrefs(c);

/** What LifeSync may notify about, when, and how it looks and sounds in words. */
export function NotifyControls() {
	const prefs = useNotifyPrefs();
	const theme = useColors();
	return (
		<>
			{Platform.OS !== "web" && (
				<>
					<Head text="All day" />
					<Toggle label="Today card" hint={IPHONE ? "Your next habit, on your lock screen" : "Your next habit, always in your notifications"} icon="flower-outline" value={prefs.day} onChange={(day) => change({ day })} />
					{prefs.day && !IPHONE && <TimeLine label="Shows from" value={prefs.dayFrom} onChange={(dayFrom) => change({ dayFrom })} />}
					{prefs.day && (
						<Note>
							Silent. Shows your next habit, with a button to mark it done and one to skip it for now. Swipe it away to hide it until tomorrow.
							{IPHONE && " It appears when you open LifeSync and stays for up to 8 hours, then opening the app brings it back."}
						</Note>
					)}
				</>
			)}

			<Head text="Remind me about" />
			<Toggle label="Habits" hint="At the time each habit has" icon="leaf-outline" value={prefs.habits} onChange={(habits) => change({ habits })} />
			<Toggle label="Bills" hint="Before they are due" icon="receipt-outline" value={prefs.bills} onChange={(bills) => change({ bills })} />
			<Toggle label="An evening look back" hint="Only when something is still open" icon="moon-outline" value={prefs.evening} onChange={(evening) => change({ evening })} />
			{prefs.evening && <TimeLine label="Look back at" value={prefs.eveningAt} onChange={(eveningAt) => change({ eveningAt })} />}
			<Note>Water reminders are set on the Food page.</Note>

			<Head text="How they speak" />
			<Choice<Tone>
				items={[
					{ key: "gentle", label: "Gentle" },
					{ key: "plain", label: "Plain" },
					{ key: "tough", label: "Tough" },
				]}
				value={prefs.tone}
				onChange={(tone) => change({ tone })}
			/>
			<Text style={[styles.quote, { color: theme.text }]}>{words[prefs.tone].habit}</Text>
			<Note>A habit with its own question asks that instead.</Note>

			<Head text="Picture" />
			<Choice<Picture>
				items={[
					{ key: "full", label: "Large" },
					{ key: "small", label: "Small" },
					{ key: "none", label: "None" },
				]}
				value={prefs.picture}
				onChange={(picture) => change({ picture })}
			/>

			<Head text="Snooze for" />
			<Choice<number>
				items={[5, 10, 30, 60].map((n) => ({ key: n, label: n === 60 ? "1 hour" : `${n} min` }))}
				value={prefs.snooze}
				onChange={(snooze) => change({ snooze })}
			/>
			<Line label="Show me one" hint="Arrives in a few seconds" icon="eye-outline" onPress={() => void NotificationService.sendTestReminder(2)} />
		</>
	);
}

function TimeLine({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
	const theme = useColors();
	const [open, setOpen] = useState(false);
	const [h, m] = value.split(":").map(Number);
	const at = new Date();
	at.setHours(h, m, 0, 0);
	return (
		<>
			<Line label={label} icon="time-outline" onPress={() => setOpen(!open)} right={<Text style={[styles.time, { color: theme.primary }]}>{value}</Text>} />
			{open && (
				<DateTimePicker
					value={at}
					mode="time"
					display={Platform.OS === "ios" ? "spinner" : "default"}
					textColor={theme.text}
					themeVariant={theme.mode}
					onChange={(event, date) => {
						if (Platform.OS === "android") setOpen(false);
						if (event.type !== "set" || !date) return;
						onChange(`${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`);
					}}
				/>
			)}
		</>
	);
}

const styles = StyleSheet.create({
	quote: { fontSize: 20, fontWeight: "800", paddingHorizontal: 20, paddingTop: 16 },
	time: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
