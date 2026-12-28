import { useModuleStore } from "@/src/context/moduleContext";
import { useColors } from "@/src/context/themeContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Platform, StyleSheet, TextInput, View } from "react-native";
import { Line, Note, Page } from "./parts";
import { SettingsPart } from "./types";

type Entry = { label: string; words: string; part: SettingsPart | "updates"; where: string; icon: string };

/** Everything that can be set, with the words people might look for. */
const ENTRIES: Entry[] = [
	{ label: "Theme", words: "colour color dark light mode night black amoled lotus ocean forest", part: "look", where: "Look", icon: "color-palette-outline" },
	{ label: "Accent colour", words: "color highlight button", part: "look", where: "Look", icon: "color-fill-outline" },
	{ label: "Text size", words: "font bigger smaller large letters", part: "look", where: "Look", icon: "text-outline" },
	{ label: "App icon", words: "logo launcher home screen", part: "look", where: "Look", icon: "apps-outline" },
	{ label: "Your character", words: "avatar person picture", part: "look", where: "Look", icon: "sparkles-outline" },
	{ label: "Switch to Classic", words: "design old bloom previous", part: "look", where: "Look", icon: "swap-horizontal-outline" },
	{ label: "Turn modules on or off", words: "habits fitness workout money finance hide disable", part: "modules", where: "Your modules", icon: "toggle-outline" },
	{ label: "Order of the bottom bar", words: "move arrange tabs first start opens", part: "modules", where: "Your modules", icon: "reorder-three-outline" },
	{ label: "Reminders on or off", words: "notifications push permission", part: "reminders", where: "Reminders", icon: "notifications-outline" },
	{ label: "Today card", words: "notification ongoing sticky pinned lotus all day hide lock screen", part: "reminders", where: "Reminders", icon: "flower-outline" },
	{ label: "Which reminders you get", words: "notification types habits bills evening nudge", part: "reminders", where: "Reminders", icon: "options-outline" },
	{ label: "How reminders speak", words: "tone gentle tough strict words", part: "reminders", where: "Reminders", icon: "chatbubble-outline" },
	{ label: "Snooze time and picture", words: "minutes image painting notification", part: "reminders", where: "Reminders", icon: "image-outline" },
	{ label: "Reminder sound", words: "ringtone tone chime bell music notification", part: "reminders", where: "Reminders", icon: "musical-notes-outline" },
	{ label: "Alarm sound", words: "ringtone tone wake loud", part: "reminders", where: "Reminders", icon: "alarm-outline" },
	{ label: "Vibration", words: "buzz silent mute haptic", part: "reminders", where: "Reminders", icon: "phone-portrait-outline" },
	{ label: "Categories", words: "expense income spending add own", part: "money", where: "Money", icon: "pricetags-outline" },
	{ label: "Spot payments", words: "detect automatic sms upi bank read", part: "money", where: "Money", icon: "flash-outline" },
	{ label: "Let AI read hard bank messages", words: "sms groq privacy", part: "money", where: "Money", icon: "chatbox-ellipses-outline" },
	{ label: "Back up now", words: "cloud sync save upload copy", part: "data", where: "Your data", icon: "cloud-upload-outline" },
	{ label: "Back up by itself", words: "auto sync automatic interval minutes", part: "data", where: "Your data", icon: "sync-outline" },
	{ label: "Reload everything", words: "restore download refresh cloud", part: "data", where: "Your data", icon: "cloud-download-outline" },
	{ label: "Delete all my data", words: "remove erase clear reset", part: "data", where: "Your data", icon: "trash-outline" },
	{ label: "AI allowance", words: "quota limit usage tokens left", part: "ai", where: "AI allowance", icon: "speedometer-outline" },
	{ label: "Your Gemini key", words: "api google own", part: "ai", where: "AI allowance", icon: "key-outline" },
	{ label: "Check for updates", words: "version new install latest about", part: "updates", where: "Settings", icon: "arrow-up-circle-outline" },
	{ label: "Developer tools", words: "test scheduled debug", part: "tools", where: "Settings", icon: "construct-outline" },
];

export function SearchPage({
	query,
	onQuery,
	onBack,
	onOpen,
	tools,
	onUpdates,
}: {
	query: string;
	onQuery: (query: string) => void;
	onBack: () => void;
	onOpen: (part: SettingsPart) => void;
	tools: boolean;
	onUpdates: () => void;
}) {
	const theme = useColors();
	const money = useModuleStore((s) => s.enabledModules.includes("finance"));
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const found = ENTRIES.filter(
		(e) =>
			(e.part !== "tools" || tools) &&
			(e.part !== "money" || money) &&
			(e.label !== "Spot payments" || Platform.OS === "android") &&
			// Every word typed has to start a word of the entry.
			words.every((w) => `${e.label} ${e.where} ${e.words}`.toLowerCase().split(/\s+/).some((x) => x.startsWith(w))),
	);
	return (
		<Page
			title="Search settings"
			onBack={onBack}
			pinned={
				<View style={[styles.box, { backgroundColor: theme.surfaceLight }]}>
					<Ionicons name="search" size={20} color={theme.textMuted} />
					<TextInput
						value={query}
						onChangeText={onQuery}
						autoFocus={!query}
						placeholder="Ringtone, dark, backup"
						placeholderTextColor={theme.textMuted}
						style={[styles.input, { color: theme.text }]}
						returnKeyType="search"
						accessibilityLabel="Search settings"
					/>
				</View>
			}
		>
			{found.map((e) => (
				<Line key={e.label} label={e.label} hint={e.where} icon={e.icon} onPress={() => (e.part === "updates" ? onUpdates() : onOpen(e.part))} />
			))}
			{!found.length && <Note>Nothing called "{query.trim()}". Try a shorter word.</Note>}
		</Page>
	);
}

const styles = StyleSheet.create({
	box: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, borderRadius: 16, marginHorizontal: 20, marginTop: 8, marginBottom: 6, paddingHorizontal: 15 },
	input: { flex: 1, fontSize: 16, paddingVertical: 0 },
});
