import { HABIT_COLORS } from "@/src/components/habits/HabitFormModal";
import { PressableScale } from "@/src/components/PressableScale";
import { clearOfNotch } from "@/src/components/SafeAreaFrame";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useBloomUi } from "@/src/context/bloomUiStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { useReadStore } from "@/src/context/readStore";
import { useTheme } from "@/src/context/themeContext";
import { PLACES } from "@/src/data/habitPlaces";
import { Read, READS } from "@/src/data/reads";
import { labelOn, mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

/** The cover, its pages, and what to do with it. */
export const pagesOf = (read: Read) => read.pages.length + 2;

export function Book({ read, userId, onClose }: { read: Read; userId: string; onClose: () => void }) {
	const { theme, isDark } = useTheme();
	const router = useRouter();
	const { width, height } = useWindowDimensions();
	const count = pagesOf(read);
	const [page, setPage] = useState(() => {
		const kept = useReadStore.getState().readings[userId]?.[read.id];
		return kept && !kept.finished ? Math.min(kept.page, count - 1) : 0;
	});
	const pager = useRef<ScrollView>(null);
	const habitsOn = useModuleStore((s) => s.enabledModules.includes("habits"));
	const planted = useHabitStore((s) => s.habits.some((h) => !h.isArchived && h.name.trim().toLowerCase() === read.plant.name.toLowerCase()));

	// Looking at the cover isn't reading yet.
	useEffect(() => {
		if (page > 0) useReadStore.getState().turnTo(userId, read.id, page, page === count - 1);
	}, [page, userId, read.id, count]);

	const go = (to: number) => {
		pager.current?.scrollTo({ x: to * width, animated: true });
		setPage(to);
	};
	const plant = () => {
		onClose();
		useBloomUi.getState().setSeed({ preset: read.plant, color: HABIT_COLORS[READS.indexOf(read) % HABIT_COLORS.length] });
		router.navigate("/(tabs)" as any);
	};

	const last = page === count - 1;
	const pictureH = Math.round(Math.min(height * 0.42, 400));
	const ink = labelOn(theme.primary);
	const text = { fontSize: 21, lineHeight: 34, color: theme.text } as const;
	const head = { fontFamily: BLOOM_DISPLAY, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, color: theme.text, marginBottom: 14 } as const;

	return (
		<Modal visible animationType="slide" onRequestClose={() => (page > 0 ? go(page - 1) : onClose())} statusBarTranslucent navigationBarTranslucent>
			<StatusBar barStyle="light-content" />
			<View style={{ flex: 1, backgroundColor: theme.background }}>
				<View style={{ height: pictureH, backgroundColor: mix(read.cloth, "#0B1026", 0.55) }}>
					<Image source={PLACES[read.place].day} style={{ width, height: pictureH }} resizeMode="cover" accessibilityIgnoresInvertColors />
					<Svg width={width} height={pictureH} style={StyleSheet.absoluteFill} pointerEvents="none">
						<Defs>
							<LinearGradient id="bookTop" x1="0" y1="0" x2="0" y2="1">
								<Stop offset={0} stopColor="#070B1C" stopOpacity={0.85} />
								<Stop offset={1} stopColor="#070B1C" stopOpacity={0} />
							</LinearGradient>
						</Defs>
						<Rect width={width} height={130} fill="url(#bookTop)" />
						{/* An open book: two pages curling away from the fold. */}
						<Path d={`M0 ${pictureH + 1}V${pictureH - 12}Q${width * 0.27} ${pictureH - 40} ${width / 2} ${pictureH - 8}Q${width * 0.73} ${pictureH - 40} ${width} ${pictureH - 12}V${pictureH + 1}Z`} fill={theme.background} />
					</Svg>
					<View style={[styles.top, { top: clearOfNotch(14) }]}>
						<View style={styles.marks} accessible accessibilityLabel={`Page ${page + 1} of ${count}`}>
							{Array.from({ length: count }, (_, i) => (
								<View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF", opacity: i <= page ? 1 : 0.35 }} />
							))}
						</View>
						<Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close the book">
							<Ionicons name="close" size={26} color="#FFFFFF" />
						</Pressable>
					</View>
				</View>

				<ScrollView
					ref={pager}
					horizontal
					pagingEnabled
					showsHorizontalScrollIndicator={false}
					contentOffset={{ x: page * width, y: 0 }}
					onMomentumScrollEnd={(e) => setPage(Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
					style={{ flex: 1 }}
				>
					<Page width={width}>
						<Text style={[head, { fontSize: 34, lineHeight: 39, marginBottom: 6 }]} accessibilityRole="header">
							{read.title}
						</Text>
						<Text style={{ fontSize: 16, color: theme.textSecondary, marginBottom: 20 }}>{read.author}</Text>
						<Text style={text}>{read.line}.</Text>
					</Page>
					{read.pages.map((p) => (
						<Page key={p.head} width={width}>
							<Text style={head} accessibilityRole="header">
								{p.head}
							</Text>
							<Text style={text}>{p.text}</Text>
						</Page>
					))}
					<Page width={width}>
						<Text style={head} accessibilityRole="header">
							Take one thing with you
						</Text>
						<Text style={[text, { fontWeight: "700" }]}>{read.plant.name}</Text>
						<Text style={[text, { color: theme.textSecondary }]}>{read.plant.why}</Text>
						{habitsOn && planted && <Text style={{ fontSize: 16, lineHeight: 24, color: theme.success, fontWeight: "600", marginTop: 14 }}>Already one of your habits</Text>}
					</Page>
				</ScrollView>

				<View style={[styles.foot, { paddingBottom: 16 + (initialWindowMetrics?.insets.bottom ?? 0) }]}>
					{last && habitsOn && !planted ? (
						<>
							<Button label="Make it a habit" icon="leaf" color={theme.primary} ink={ink} onPress={plant} />
							<Pressable onPress={onClose} style={styles.quiet} accessibilityRole="button">
								<Text style={{ fontSize: 16, fontWeight: "600", color: theme.textSecondary }}>Not now</Text>
							</Pressable>
						</>
					) : (
						<Button label={last ? "Close the book" : page === 0 ? "Start reading" : "Next page"} color={isDark ? theme.surfaceLight : theme.primary} ink={isDark ? theme.text : ink} onPress={() => (last ? onClose() : go(page + 1))} />
					)}
				</View>
			</View>
		</Modal>
	);
}

const Page = ({ width, children }: { width: number; children: React.ReactNode }) => (
	<ScrollView style={{ width }} contentContainerStyle={{ paddingHorizontal: 26, paddingTop: 22, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
		{children}
	</ScrollView>
);

const Button = ({ label, icon, color, ink, onPress }: { label: string; icon?: string; color: string; ink: string; onPress: () => void }) => (
	<PressableScale onPress={onPress} pressedScale={0.97} style={[styles.button, { backgroundColor: color }]} accessibilityRole="button">
		{icon && <Ionicons name={icon as any} size={19} color={ink} />}
		<Text style={{ fontSize: 17, fontWeight: "700", color: ink }}>{label}</Text>
	</PressableScale>
);

const styles = StyleSheet.create({
	top: { position: "absolute", left: 20, right: 8, flexDirection: "row", alignItems: "center", gap: 8 },
	marks: { flex: 1, flexDirection: "row", gap: 5 },
	close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
	foot: { paddingHorizontal: 22, paddingTop: 8 },
	button: { height: 56, borderRadius: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
	quiet: { height: 48, alignItems: "center", justifyContent: "center" },
});
