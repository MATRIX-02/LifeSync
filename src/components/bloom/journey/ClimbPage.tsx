import { clearOfNotch } from "@/src/components/SafeAreaFrame";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useColors } from "@/src/context/themeContext";
import { JOURNEY_DAYS } from "@/src/services/game/quests";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import { GestureResponderEvent, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { RISE, SPOTS } from "./climb";
import { ClimbMap } from "./ClimbMap";
import { Climb, StartButton, whereYouAre } from "./status";

const HILL = 40;

/** The whole mountain. Opens where you stand; tap a flower to see its day. */
export function ClimbPage({ climb, onStart, onClose }: { climb: Climb; onStart: () => void; onClose: () => void }) {
	const theme = useColors();
	const { width, height } = useWindowDimensions();
	const [panel, setPanel] = useState(190);
	const [picked, setPicked] = useState<number | null>(null);
	const { days, dates, today } = climb;
	const top = clearOfNotch(12);
	const total = RISE * width;
	const room = height - panel + HILL;
	const startAt = Math.max(0, Math.min(total - room, SPOTS[days].y * width - room * 0.52));
	const words = whereYouAre(climb);

	const pick = (e: GestureResponderEvent) => {
		const { locationX: x, locationY: y } = e.nativeEvent;
		let best: [number, number] = [30, 0];
		for (let day = 1; day <= days; day++) {
			const far = Math.hypot(SPOTS[day].x * width - x, SPOTS[day].y * width - y);
			if (far < best[0]) best = [far, day];
		}
		setPicked(best[1] === picked ? null : best[1] || null);
	};
	const opened = useMemo(() => {
		if (!picked || dates[picked - 1] === undefined) return null;
		const d = new Date(dates[picked - 1] * 86400000);
		return dates[picked - 1] === today
			? "Opened today"
			: `Opened ${new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`;
	}, [dates, picked, today]);

	return (
		<Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
			<StatusBar barStyle="light-content" />
			<View style={{ flex: 1, backgroundColor: "#0A1036" }}>
				<ScrollView contentOffset={{ x: 0, y: startAt }} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never" contentContainerStyle={{ height: total + panel - HILL }}>
					<Pressable onPress={pick} style={{ width, height: total }} accessible accessibilityLabel={`${words.title}. ${words.text}`}>
						<ClimbMap width={width} days={days} character={climb.character} stage={climb.stage} alive={climb.started} waiting={climb.waiting} picked={picked} />
					</Pressable>
				</ScrollView>

				<Svg width={width} height={top + 92} style={{ position: "absolute", top: 0 }} pointerEvents="none">
					<Defs>
						<LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
							<Stop offset="0" stopColor="#070B1C" stopOpacity={0.78} />
							<Stop offset="0.55" stopColor="#070B1C" stopOpacity={0.5} />
							<Stop offset="1" stopColor="#070B1C" stopOpacity={0} />
						</LinearGradient>
					</Defs>
					<Rect width={width} height={top + 92} fill="url(#shade)" />
				</Svg>
				<View style={[styles.top, { top }]} pointerEvents="box-none">
					<Text style={styles.title} accessibilityRole="header">
						66 days
					</Text>
					<Pressable onPress={onClose} hitSlop={14} accessibilityRole="button" accessibilityLabel="Close">
						<Ionicons name="close" size={28} color="#FFFFFF" />
					</Pressable>
				</View>

				<View style={styles.panel} onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))}>
					<Svg width={width} height={HILL + 1} pointerEvents="none">
						<Path d={`M0 ${HILL + 1}V24C${width * 0.2} 0 ${width * 0.42} 4 ${width * 0.6} 18S${width * 0.9} 34 ${width} 14V${HILL + 1}Z`} fill={theme.background} />
					</Svg>
					<View style={{ backgroundColor: theme.background, paddingHorizontal: 20, paddingBottom: 18 + (initialWindowMetrics?.insets.bottom ?? 0) }} accessibilityLiveRegion="polite">
						<Text style={{ fontFamily: BLOOM_DISPLAY, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: theme.text }}>{opened ? `Day ${picked} of ${JOURNEY_DAYS}` : words.title}</Text>
						<Text style={{ fontSize: 15, lineHeight: 22, minHeight: 44, color: theme.textSecondary, marginTop: 3 }}>{opened ?? words.text}</Text>
						{climb.canStart && <StartButton climb={climb} onPress={onStart} />}
					</View>
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	top: { position: "absolute", left: 20, right: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
	title: { fontFamily: BLOOM_DISPLAY, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, color: "#FFFFFF" },
	panel: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
