import { PressableScale } from "@/src/components/PressableScale";
import { useColors } from "@/src/context/themeContext";
import type { SyncModule } from "@/src/services/syncService";
import { labelOn, mix } from "@/src/utils/color";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Head } from "../train/BloomTrain";
import { ago, Choice, Line, Note, Page, Toggle } from "./parts";
import { MODULES, savedLine, useOnModules, useQueue } from "./status";
import { SettingsProps } from "./types";

const SYNC = { habits: "habits", workout: "workouts", finance: "finance" } as const;

/** Where everything is kept. Each action says what it does to the data. */
export function DataPage(p: SettingsProps) {
	const theme = useColors();
	const on = useOnModules();
	const queue = useQueue();
	const saved = savedLine(queue, p.signedIn);
	const busy = p.syncing !== null || p.restoring !== null;

	if (!p.signedIn)
		return (
			<Page title="Your data" onBack={p.onBack}>
				<Text style={[styles.big, { color: theme.text }]}>You're not signed in</Text>
				<Note>Sign in to keep your data safe and use it on another phone.</Note>
				<Main label="Sign in" onPress={p.onSignIn} />
			</Page>
		);

	return (
		<Page title="Your data" onBack={p.onBack}>
			<Text style={[styles.big, { color: saved.bad ? mix(theme.error, theme.text, 0.25) : theme.text }]}>{saved.text}</Text>
			<Note>
				{queue.failed
					? "The banner at the top of the app shows which changes these are."
					: queue.pending
						? "They're kept on this phone and go up by themselves when you're online."
						: "Every change goes to your account as you make it."}
			</Note>
			<Main label="Back up now" busy={p.syncing === "all"} disabled={busy} onPress={() => p.onSync("all")} />
			<Note>Sends a full copy of what's on this phone to your account.</Note>

			<View style={{ marginTop: 10 }}>
				<Toggle label="Back up by itself" hint={p.autoSync ? "While the app is open, every" : "Off"} icon="sync-outline" value={p.autoSync} onChange={p.onAutoSync} />
				{p.autoSync && (
					<Choice
						items={[
							{ key: 1, label: "1 min" },
							{ key: 5, label: "5" },
							{ key: 15, label: "15" },
							{ key: 30, label: "30" },
							{ key: 60, label: "1 hour" },
						]}
						value={p.interval}
						onChange={p.onInterval}
					/>
				)}
			</View>

			<Head text="One at a time" />
			{on.map((m) => {
				const module: SyncModule = SYNC[m];
				const last = ago(p.syncedAt[SYNC[m]]);
				return (
					<View key={m} style={styles.one}>
						<View style={{ flex: 1 }}>
							<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{MODULES[m].label}</Text>
							<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }}>{last ? `Backed up ${last}` : "No full backup yet"}</Text>
						</View>
						<Word label="Back up" about={MODULES[m].label} busy={p.syncing === module} disabled={busy} onPress={() => p.onSync(module)} />
						<Word label="Reload" about={MODULES[m].label} busy={p.restoring === module} disabled={busy} onPress={() => p.onRestore(module)} />
					</View>
				);
			})}

			<Head text="Start over" />
			<Line
				label="Reload everything"
				hint="Replaces what this phone shows with what's in your account"
				icon="cloud-download-outline"
				disabled={busy}
				onPress={() => p.onRestore("all")}
				right={p.restoring === "all" ? <ActivityIndicator color={theme.primary} /> : undefined}
			/>
			<Line label="Delete all my data" hint="Removes habits, workouts and money from your account for good. There is no other copy" icon="trash-outline" color={theme.error} disabled={busy} onPress={p.onDelete} />
		</Page>
	);
}

function Main({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
	const theme = useColors();
	const ink = labelOn(theme.primary);
	return (
		<PressableScale onPress={onPress} disabled={disabled} pressedScale={0.97} style={[styles.main, { backgroundColor: theme.primary, opacity: disabled && !busy ? 0.5 : 1 }]} accessibilityRole="button" accessibilityLabel={label}>
			{busy ? <ActivityIndicator color={ink} /> : <Text style={{ fontSize: 17, fontWeight: "700", color: ink }}>{label}</Text>}
		</PressableScale>
	);
}

function Word({ label, about, onPress, busy, disabled }: { label: string; about: string; onPress: () => void; busy: boolean; disabled: boolean }) {
	const theme = useColors();
	return (
		<Pressable onPress={onPress} disabled={disabled} style={styles.word} accessibilityRole="button" accessibilityLabel={`${label} ${about}`}>
			{busy ? <ActivityIndicator size="small" color={theme.primary} /> : <Text style={{ fontSize: 15, fontWeight: "600", color: theme.primary, opacity: disabled ? 0.5 : 1 }}>{label}</Text>}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	big: { fontSize: 24, lineHeight: 30, fontWeight: "700", paddingHorizontal: 20, marginTop: 12, marginBottom: 2 },
	main: { height: 54, borderRadius: 18, marginHorizontal: 20, marginTop: 8, marginBottom: 6, alignItems: "center", justifyContent: "center" },
	one: { flexDirection: "row", alignItems: "center", minHeight: 60, paddingLeft: 20, paddingRight: 8 },
	word: { minWidth: 66, minHeight: 48, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
});
