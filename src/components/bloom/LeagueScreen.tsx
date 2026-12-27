import { Alert } from "@/src/components/CustomAlert";
import { LoadingState } from "@/src/components/LoadingState";
import { PressableScale } from "@/src/components/PressableScale";
import type { CharacterId } from "@/src/constants/characters";
import { useAuthStore } from "@/src/context/authStore";
import { useLeagueActions, useLeagueStore } from "@/src/context/leagueStore";
import { Theme, useColors, useTheme } from "@/src/context/themeContext";
import type { StageId } from "@/src/services/game/xp";
import { LeagueMember, LeagueTable, TIERS } from "@/src/services/leagueService";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
	KeyboardAvoidingView,
	RefreshControl,
	ScrollView,
	StatusBar,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import { CharacterAvatar } from "./CharacterArt";
import { LeagueCrest } from "./LeagueCrest";

const POINTS = [
	["leaf", "Finish a habit", "20 each, for up to 10 habits a day"],
	["barbell", "Finish a workout", "60, plus 1 a minute, up to twice a day"],
	["wallet", "Track your money", "10 a day"],
] as const;

const ordinal = (n: number) => {
	const tens = n % 100;
	if (tens >= 11 && tens <= 13) return `${n}th`;
	return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};

const timeLeft = (endsAt: string, now: number) => {
	const minutes = Math.max(0, Math.floor((new Date(endsAt).getTime() - now) / 60000));
	const days = Math.floor(minutes / 1440);
	const hours = Math.floor((minutes % 1440) / 60);
	if (days > 0) return `${days}d ${hours}h left`;
	if (hours > 0) return `${hours}h ${minutes % 60}m left`;
	return minutes > 0 ? `${minutes}m left` : "Week over";
};

/** Weekly league: join, and see where you stand. */
export function LeagueScreen() {
	const theme = useColors();
	const { isDark } = useTheme();
	const s = useMemo(() => createStyles(theme), [theme]);
	const router = useRouter();
	const { status, table } = useLeagueStore();
	const { refresh, leave } = useLeagueActions();
	const [refreshing, setRefreshing] = useState(false);
	const [now, setNow] = useState(Date.now());

	useFocusEffect(
		useCallback(() => {
			refresh();
			setNow(Date.now());
			const timer = setInterval(() => setNow(Date.now()), 60000);
			return () => clearInterval(timer);
		}, [refresh]),
	);

	const confirmLeave = () =>
		Alert.alert("Leave the league?", "You'll disappear from this week's group. Your tier is kept in case you come back.", [
			{ text: "Stay", style: "cancel" },
			{
				text: "Leave",
				style: "destructive",
				onPress: async () => {
					if (!(await leave())) Alert.error("Couldn't leave", "Check your connection and try again.");
				},
			},
		]);

	return (
		<KeyboardAvoidingView style={s.screen} behavior="padding">
			<StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.background} />
			<View style={s.header}>
				<TouchableOpacity style={s.back} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
					<Ionicons name="arrow-back" size={24} color={theme.text} />
				</TouchableOpacity>
				<Text style={s.title}>League</Text>
				{table && (
					<View style={s.pill}>
						<Ionicons name="time-outline" size={16} color={theme.textSecondary} />
						<Text style={s.pillText}>{timeLeft(table.endsAt, now)}</Text>
					</View>
				)}
			</View>
			<ScrollView
				contentContainerStyle={s.body}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={async () => {
							setRefreshing(true);
							await refresh();
							setRefreshing(false);
						}}
						tintColor={theme.primary}
						colors={[theme.primary]}
					/>
				}
			>
				{table ? (
					<>
						<Table table={table} theme={theme} s={s} />
						<HowPoints s={s} theme={theme} />
						<TouchableOpacity style={s.leave} onPress={confirmLeave} accessibilityRole="button">
							<Text style={s.leaveText}>Leave the league</Text>
						</TouchableOpacity>
					</>
				) : status === "out" ? (
					<Join s={s} theme={theme} />
				) : status === "loading" ? (
					<LoadingState label="Loading your league…" />
				) : (
					<View style={s.message}>
						<LeagueCrest tier={2} size={150} />
						<Text style={s.tier}>{status === "unavailable" ? "Leagues open soon" : "Couldn't load your league"}</Text>
						<Text style={s.note}>
							{status === "unavailable"
								? "Weekly groups aren't switched on yet. Your level and XP keep growing in the meantime."
								: "Check your connection and try again."}
						</Text>
						<PressableScale pressedScale={0.97} style={s.button} onPress={refresh} accessibilityRole="button">
							<Text style={s.buttonText}>Try again</Text>
						</PressableScale>
					</View>
				)}
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

type Styles = ReturnType<typeof createStyles>;

function Table({ table, theme, s }: { table: LeagueTable; theme: Theme; s: Styles }) {
	const { members, up, down, tier, last } = table;
	const size = members.length;
	const me = members.find((m) => m.me);
	// Tiers share a group while there are few players, so name the next tier only
	// when it's the same for everyone.
	const mixed = members.some((m) => m.tier !== tier);
	const ahead = me && members.find((m) => m.place === me.place - 1);

	const standing = !me
		? ""
		: size === 1
			? "You're the first one here this week"
			: ahead
				? `${ordinal(me.place)} of ${size}, ${ahead.points - me.points || 1} ${ahead.points - me.points > 1 ? "points" : "point"} behind ${ordinal(ahead.place)}`
				: `1st of ${size}`;
	const lastWeek =
		last &&
		`Last week: ${ordinal(last.place)} of ${last.size}. ${
			last.outcome === "up"
				? `You moved up to ${TIERS[last.tier]}.`
				: last.outcome === "down"
					? `You dropped to ${TIERS[last.tier]}.`
					: `You stayed in ${TIERS[last.tier]}.`
		}`;

	return (
		<>
			<View style={[s.card, s.top]}>
				<LeagueCrest tier={tier} size={156} />
				<Text style={s.tier}>{TIERS[tier]}</Text>
				<Text style={s.note}>{standing}</Text>
				{!!lastWeek && <Text style={s.last}>{lastWeek}</Text>}
			</View>

			<View style={s.list}>
				{members.map((m) => (
					<React.Fragment key={m.place}>
						{down > 0 && tier > 0 && m.place === size - down + 1 && (
							<Zone icon="chevron-down" color={theme.error} s={s} text={`${down === 1 ? "Last place drops" : `Last ${down} drop`} ${mixed ? "a tier" : `to ${TIERS[tier - 1]}`}`} />
						)}
						<Row m={m} theme={theme} s={s} />
						{up > 0 && tier < TIERS.length - 1 && m.place === up && (
							<Zone
								icon="chevron-up"
								color={theme.success}
								s={s}
								text={`${up === 1 ? "1st place moves" : `Top ${up} move`} up ${mixed ? "a tier" : `to ${TIERS[tier + 1]}`}`}
							/>
						)}
					</React.Fragment>
				))}
			</View>
		</>
	);
}

function Row({ m, theme, s }: { m: LeagueMember; theme: Theme; s: Styles }) {
	const ink = m.me ? readableOn(theme.primary) : theme.text;
	return (
		<View
			style={[s.row, m.me && { backgroundColor: theme.primary }]}
			accessible
			accessibilityLabel={`${ordinal(m.place)}, ${m.me ? "you" : m.name}, ${m.points} points`}
		>
			<Text style={[s.place, { color: ink }]}>{m.place}</Text>
			<CharacterAvatar character={m.look as CharacterId} stage={m.stage as StageId} size={42} />
			<Text style={[s.name, { color: ink }]} numberOfLines={1}>
				{m.me ? `${m.name} (you)` : m.name}
			</Text>
			<Text style={[s.points, { color: ink }]}>{m.points.toLocaleString()}</Text>
		</View>
	);
}

function Zone({ icon, color, text, s }: { icon: "chevron-up" | "chevron-down"; color: string; text: string; s: Styles }) {
	const theme = useColors();
	const ink = mix(color, theme.text, 0.25);
	return (
		<View style={[s.zone, { backgroundColor: mix(theme.surface, color, 0.12) }]}>
			<Ionicons name={icon} size={16} color={ink} />
			<Text style={[s.zoneText, { color: ink }]}>{text}</Text>
		</View>
	);
}

function HowPoints({ s, theme }: { s: Styles; theme: Theme }) {
	return (
		<View style={s.card}>
			<Text style={s.heading}>How you earn points</Text>
			{POINTS.map(([icon, title, text]) => (
				<View key={title} style={s.how}>
					<Ionicons name={icon} size={20} color={theme.primary} />
					<View style={{ flex: 1 }}>
						<Text style={s.howTitle}>{title}</Text>
						<Text style={s.howText}>{text}</Text>
					</View>
				</View>
			))}
			<Text style={[s.howText, { marginTop: 10 }]}>
				Log things the same day or the day after. Older entries still earn XP, but not league points.
			</Text>
		</View>
	);
}

function Join({ s, theme }: { s: Styles; theme: Theme }) {
	const fullName = useAuthStore((st) => st.profile?.full_name);
	const lastName = useLeagueStore((st) => st.lastName);
	const { join } = useLeagueActions();
	const suggestion = lastName ?? fullName?.trim().split(/\s+/)[0]?.slice(0, 20) ?? "";
	const [name, setName] = useState(suggestion);
	const [touched, setTouched] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		if (!touched) setName(suggestion);
	}, [suggestion, touched]);

	const submit = async () => {
		if (name.trim().length < 2) return setError("Use at least 2 letters.");
		setBusy(true);
		setError("");
		const result = await join(name);
		setBusy(false);
		if (result === "bad-name") setError("Use 2 to 20 letters or numbers, without links or symbols like @ and /.");
		else if (result !== "in") setError("Couldn't join. Check your connection and try again.");
	};

	return (
		<>
			<View style={[s.card, s.top]}>
				<LeagueCrest tier={2} size={172} />
				<Text style={s.tier}>Join the weekly league</Text>
				<Text style={s.note}>
					Up to 30 people, one week. Finish near the top to move up from Bronze towards Legend. Everyone starts from zero
					each Monday.
				</Text>
			</View>
			<View style={s.card}>
				<Text style={s.heading}>Your league name</Text>
				<TextInput
					style={[s.input, !!error && { borderColor: theme.error }]}
					value={name}
					onChangeText={(v) => {
						setTouched(true);
						setError("");
						setName(v);
					}}
					maxLength={20}
					placeholder="Name others will see"
					placeholderTextColor={theme.textMuted}
					accessibilityLabel="Your league name"
					returnKeyType="done"
					onSubmitEditing={submit}
				/>
				{!!error && (
					<Text style={s.error} accessibilityLiveRegion="polite">
						{error}
					</Text>
				)}
				<Text style={s.howText}>
					Your group sees this name, your character, tier and points. They never see your habits, workouts, money or
					email.
				</Text>
				<PressableScale
					pressedScale={0.97}
					style={[s.button, busy && { opacity: 0.6 }]}
					disabled={busy}
					onPress={submit}
					accessibilityRole="button"
					accessibilityState={{ busy }}
				>
					<Text style={s.buttonText}>{busy ? "Joining…" : "Join this week"}</Text>
				</PressableScale>
			</View>
			<HowPoints s={s} theme={theme} />
		</>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		screen: { flex: 1, backgroundColor: theme.background },
		header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, minHeight: 56 },
		back: { width: 44, height: 44, marginLeft: -10, alignItems: "center", justifyContent: "center" },
		title: { flex: 1, fontSize: 22, fontWeight: "700", color: theme.text },
		pill: {
			flexDirection: "row",
			alignItems: "center",
			gap: 5,
			height: 32,
			paddingHorizontal: 11,
			borderRadius: 12,
			backgroundColor: theme.surface,
		},
		pillText: { fontSize: 13, fontWeight: "700", color: theme.text, fontVariant: ["tabular-nums"] },
		body: { paddingHorizontal: 16, paddingBottom: 40, gap: 12, flexGrow: 1 },
		card: { backgroundColor: theme.surface, borderRadius: 20, padding: 16 },
		top: { alignItems: "center", paddingVertical: 20 },
		message: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, paddingBottom: 60 },
		tier: { fontSize: 28, lineHeight: 34, fontWeight: "800", color: theme.text, textAlign: "center", marginTop: 6 },
		note: { fontSize: 15, lineHeight: 21, color: theme.textSecondary, textAlign: "center", marginTop: 4 },
		last: { fontSize: 13, lineHeight: 18, color: theme.textSecondary, textAlign: "center", marginTop: 10 },
		list: { backgroundColor: theme.surface, borderRadius: 20, overflow: "hidden", paddingVertical: 4 },
		row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 9 },
		place: { width: 26, fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
		name: { flex: 1, fontSize: 15, fontWeight: "600" },
		points: { fontSize: 17, fontWeight: "800", fontVariant: ["tabular-nums"] },
		zone: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8 },
		zoneText: { fontSize: 13, fontWeight: "700" },
		heading: { fontSize: 17, fontWeight: "700", color: theme.text, marginBottom: 6 },
		how: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 },
		howTitle: { fontSize: 15, fontWeight: "600", color: theme.text },
		howText: { fontSize: 13, lineHeight: 18, color: theme.textSecondary },
		input: {
			minHeight: 50,
			borderRadius: 14,
			borderWidth: 1.5,
			borderColor: theme.border,
			backgroundColor: theme.background,
			color: theme.text,
			fontSize: 16,
			paddingHorizontal: 14,
			marginBottom: 8,
		},
		error: { fontSize: 13, lineHeight: 18, color: theme.error, marginBottom: 8 },
		button: {
			alignSelf: "stretch",
			minHeight: 52,
			borderRadius: 16,
			backgroundColor: theme.primary,
			alignItems: "center",
			justifyContent: "center",
			paddingHorizontal: 28,
			marginTop: 16,
		},
		buttonText: { fontSize: 16, fontWeight: "700", color: readableOn(theme.primary) },
		leave: { minHeight: 48, alignItems: "center", justifyContent: "center" },
		leaveText: { fontSize: 14, fontWeight: "600", color: theme.textSecondary },
	});
