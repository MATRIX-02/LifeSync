import GeminiKeySettings, { useUserGeminiKey } from "@/src/components/settings/GeminiKeySettings";
import { useColors } from "@/src/context/themeContext";
import { describeDailyReset, QuotaSnapshot } from "@/src/services/insights/quota";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";
import { ago, Line, Note, Page } from "./parts";

/** How much AI is left today, and the user's own key. */
export function AiPage({ onBack, quota, checking, onCheck }: { onBack: () => void; quota: QuotaSnapshot | null; checking: boolean; onCheck: () => void }) {
	const theme = useColors();
	const key = useUserGeminiKey();
	const [editing, setEditing] = useState(false);
	const left = quota?.remainingRequests;
	const tokens = quota?.remainingTokens !== undefined && quota.limitTokens !== undefined;

	return (
		<Page title="AI allowance" onBack={onBack}>
			<Text style={[styles.big, { color: theme.text }]}>
				{key ? "Running on your own key" : left !== undefined && quota?.limitRequests !== undefined ? `${left.toLocaleString()} of ${quota.limitRequests.toLocaleString()} left today` : "Not checked yet"}
			</Text>
			<Note>
				{key
					? "Google sets its limits and they start again every day. Remove the key to use LifeSync's shared allowance."
					: `Insights and food photos use this. ${quota ? `${describeDailyReset()}. ` : ""}Checking doesn't use any of it.`}
			</Note>
			{!key && (
				<Line
					label="Check now"
					hint={quota ? `Last checked ${ago(quota.capturedAt)}${tokens ? `. ${quota.remainingTokens!.toLocaleString()} of ${quota.limitTokens!.toLocaleString()} tokens left this minute` : ""}` : "See what's left"}
					icon="refresh-outline"
					onPress={onCheck}
					disabled={checking}
					right={checking ? <ActivityIndicator color={theme.primary} /> : undefined}
				/>
			)}
			<Line label="Your Gemini key" hint={key ? "In use" : "Add a free one from Google for an allowance of your own"} icon="key-outline" onPress={() => setEditing(true)} />
			<GeminiKeySettings visible={editing} onClose={() => setEditing(false)} />
		</Page>
	);
}

const styles = StyleSheet.create({
	big: { fontSize: 24, lineHeight: 30, fontWeight: "700", paddingHorizontal: 20, marginTop: 12, marginBottom: 2 },
});
