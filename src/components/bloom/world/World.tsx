import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { SceneId, SCENES } from "@/src/constants/scenes";
import { useTopInset } from "@/src/components/SafeAreaFrame";
import { Theme, useTheme } from "@/src/context/themeContext";
import { useIsFocused } from "@react-navigation/native";
import React, { ReactNode, useEffect, useRef, useState } from "react";
import { Platform, Pressable, RefreshControl, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
	Extrapolation,
	interpolate,
	runOnJS,
	SharedValue,
	useAnimatedReaction,
	useAnimatedScrollHandler,
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withSpring,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { springs } from "@/src/utils/motion";
import { PULL, PullLotus } from "./PullLotus";

/** Android's own wheel is fine; iPhone's would sit behind the notch. */
const OWN_PULL = Platform.OS === "ios";

/** The clock's colour, set by the page being looked at. Its own component, so switching pages doesn't redraw them. */
function Clock({ light }: { light: boolean }) {
	return useIsFocused() ? <StatusBar barStyle={light ? "light-content" : "dark-content"} /> : null;
}

/** How the page meets the picture. Each module has its own. */
export type Edge = "bank" | "slash" | "shelf" | "ripple" | "bench" | "none";

export interface Section<K extends string = string> {
	key: K;
	label: string;
}

const EDGE_H = 64;

/** The ground of the page, cut to the shape of the world it belongs to. */
function PageEdge({ edge, width, theme }: { edge: Edge; width: number; theme: Theme }) {
	if (edge === "none") return null;
	const w = width;
	const [back, front] =
		edge === "slash"
			? [`M0 ${EDGE_H}V44L${w} 0V${EDGE_H}Z`, `M0 ${EDGE_H}V58L${w} 18V${EDGE_H}Z`]
			: edge === "shelf"
				? // The edge of a table, its corners worn round.
					["", `M0 ${EDGE_H}V30Q0 ${EDGE_H - 14} 26 ${EDGE_H - 14}H${w - 26}Q${w} ${EDGE_H - 14} ${w} 30V${EDGE_H}Z`]
				: edge === "bench"
					? // A plank, seen from the front.
						[`M0 ${EDGE_H}V40H${w}V${EDGE_H}Z`, `M0 ${EDGE_H}V50H${w}V${EDGE_H}Z`]
				: edge === "ripple"
					? [`M0 ${EDGE_H}V38Q${w / 2} -22 ${w} 38V${EDGE_H}Z`, `M0 ${EDGE_H}V56Q${w / 2} 2 ${w} 56V${EDGE_H}Z`]
			: [
					`M0 ${EDGE_H}V26C${w * 0.2} 0 ${w * 0.42} 6 ${w * 0.6} 24S${w * 0.9} 44 ${w} 20V${EDGE_H}Z`,
					`M0 ${EDGE_H}V44C${w * 0.16} 20 ${w * 0.4} 20 ${w * 0.58} 38S${w * 0.88} 58 ${w} 38V${EDGE_H}Z`,
				];
	return (
		<Svg width={w} height={EDGE_H} style={{ position: "absolute", bottom: -1, left: 0 }} pointerEvents="none">
			<Path d={back} fill={theme.background} opacity={0.45} />
			<Path d={front} fill={theme.background} />
		</Svg>
	);
}

/** Plain words to move around a module. No pills, no icons. */
export function Sections<K extends string>({
	items,
	active,
	onChange,
	color,
	accent,
}: {
	items: Section<K>[];
	active: K;
	onChange: (key: K) => void;
	color: string;
	accent: string;
}) {
	return (
		<View style={{ flexDirection: "row", gap: 22 }} accessibilityRole="tablist">
			{items.map((item) => {
				const on = item.key === active;
				return (
					<Pressable
						key={item.key}
						onPress={() => onChange(item.key)}
						hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
						style={{ paddingVertical: 8 }}
						accessibilityRole="tab"
						accessibilityState={{ selected: on }}
					>
						<Text style={{ fontSize: 15, fontWeight: on ? "700" : "500", color, opacity: on ? 1 : 0.85 }}>
							{item.label}
						</Text>
						<View style={{ height: 3, borderRadius: 2, marginTop: 4, backgroundColor: on ? accent : "transparent" }} />
					</Pressable>
				);
			})}
		</View>
	);
}

interface WorldProps {
	scene: SceneId;
	edge?: Edge;
	/** Height of the picture, below the status bar. */
	height: number;
	title: string;
	subtitle?: string;
	/** For a place reached from another page. */
	onBack?: () => void;
	/** Top right of the picture. */
	corner?: ReactNode;
	/** Under the title, still on the picture. */
	nav?: ReactNode;
	/** Standing in the picture. Gets the scroll position to move with it. */
	stage?: (scroll: SharedValue<number>) => ReactNode;
	/** How far the picture carries on below `height`, when the first children are painted too. */
	painted?: number;
	refreshing?: boolean;
	onRefresh?: () => void;
	children: ReactNode;
}

/** A place in the valley. The picture runs to the top of the phone and the page grows out of it. */
export function World({
	scene,
	edge = "bank",
	height,
	title,
	subtitle,
	onBack,
	corner,
	nav,
	stage,
	painted = 0,
	refreshing = false,
	onRefresh,
	children,
}: WorldProps) {
	const { theme, isDark } = useTheme();
	const { width } = useWindowDimensions();
	const top = useTopInset();
	const still = useReducedMotion();
	const total = height + top;
	const scroll = useSharedValue(0);
	/** What's under the clock: the picture, its painted continuation, or the page. */
	const [under, setUnder] = useState<"picture" | "painted" | "page">("picture");
	const past = under === "page";

	const pulls = OWN_PULL && !!onRefresh;
	const reload = useRef(onRefresh);
	reload.current = onRefresh;
	/** Stays a moment, or a quick reload looks as if nothing happened. */
	const [held, setHeld] = useState(false);
	const loading = pulls && (held || refreshing);
	const busy = useSharedValue(0);
	useEffect(() => {
		busy.value = withSpring(loading ? 1 : 0, springs.smooth);
	}, [busy, loading]);
	useEffect(() => {
		if (!held) return;
		const timer = setTimeout(() => setHeld(false), 900);
		return () => clearTimeout(timer);
	}, [held]);
	const letGo = () => {
		if (loading) return;
		setHeld(true);
		reload.current?.();
	};

	const onScroll = useAnimatedScrollHandler({
		onScroll: (e) => {
			scroll.value = e.contentOffset.y;
		},
		onEndDrag: (e) => {
			if (pulls && e.contentOffset.y < -PULL) runOnJS(letGo)();
		},
	});
	useAnimatedReaction(
		() => {
			const left = total - top - EDGE_H - scroll.value;
			return left >= 0 ? "picture" : left + painted >= 0 ? "painted" : "page";
		},
		(now, before) => {
			if (now !== before) runOnJS(setUnder)(now);
		},
		[painted, total, top],
	);

	// The picture lags behind the page, so the page reads as nearer.
	const picture = useAnimatedStyle(() => ({
		transform: [
			{ translateY: still ? 0 : scroll.value > 0 ? scroll.value * 0.42 : scroll.value * 0.5 },
			{ scale: still ? 1 : interpolate(scroll.value, [-160, 0], [1.18, 1], Extrapolation.CLAMP) },
		],
	}));
	const words = useAnimatedStyle(() => ({
		opacity: interpolate(scroll.value, [0, total * 0.45], [1, 0], Extrapolation.CLAMP),
		// Makes room for the drop while it loads.
		transform: [{ translateY: (still ? 0 : scroll.value * 0.25) + busy.value * 44 }],
	}));

	// Gone before it reaches the clock and the camera.
	const heading = useAnimatedStyle(() => ({ opacity: interpolate(scroll.value, [8, 44], [1, 0], Extrapolation.CLAMP) }));

	return (
		<View style={{ flex: 1, backgroundColor: theme.background }}>
			<Clock light={!past || isDark} />
			<Animated.ScrollView
				onScroll={onScroll}
				scrollEventThrottle={16}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{ paddingBottom: 36 }}
				refreshControl={
					onRefresh && !pulls ? (
						<RefreshControl
							refreshing={refreshing}
							onRefresh={onRefresh}
							progressViewOffset={top + 8}
							tintColor="#FFFFFF"
							colors={[theme.primary]}
						/>
					) : undefined
				}
			>
				{/* Pulled down, the sky goes on above the picture. */}
				{pulls && <View style={{ position: "absolute", top: -600, left: 0, right: 0, height: 601, backgroundColor: "#0B1022" }} />}
				<View style={{ height: total, overflow: "hidden" }}>
					<Animated.Image
						source={SCENES[scene]}
						resizeMode="cover"
						style={[{ position: "absolute", width, height: Math.max(total, width) }, picture]}
						accessibilityIgnoresInvertColors
					/>
					<Svg style={StyleSheet.absoluteFill} width={width} height={total} pointerEvents="none">
						<Defs>
							<LinearGradient id="worldTop" x1="0" y1="0" x2="0" y2="1">
								<Stop offset={0} stopColor="#070B1C" stopOpacity={0.8} />
								<Stop offset={0.62} stopColor="#070B1C" stopOpacity={0.55} />
								<Stop offset={1} stopColor="#070B1C" stopOpacity={0} />
							</LinearGradient>
						</Defs>
						<Rect width={width} height={Math.min(total, top + (nav ? 190 : 150))} fill="url(#worldTop)" />
					</Svg>
					{stage?.(scroll)}
					<PageEdge edge={edge} width={width} theme={theme} />
					<Animated.View style={[{ position: "absolute", top: top + 10, left: 20, right: 16 }, words]}>
						<Animated.View style={[{ flexDirection: "row", alignItems: "flex-start", gap: 12 }, heading]}>
							{onBack && <BackButton color="#FFFFFF" onPress={onBack} />}
							<View style={{ flex: 1 }}>
								<Text style={styles.title} accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
									{title}
								</Text>
								{!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
							</View>
							{corner}
						</Animated.View>
						{nav && <View style={{ marginTop: 6 }}>{nav}</View>}
					</Animated.View>
				</View>
				{children}
			</Animated.ScrollView>
			{/* Keeps the clock readable once the page has scrolled under it. */}
			{under !== "picture" && <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: top, backgroundColor: past ? theme.background : "#070B1CB8" }} />}
			{pulls && <PullLotus scroll={scroll} busy={busy} loading={loading} top={top} />}
		</View>
	);
}

/** Same header, off the picture: for the pages inside a module that are lists and forms. */
export function PageHeader({
	title,
	nav,
	onBack,
	right,
}: {
	title: string;
	nav?: ReactNode;
	onBack?: () => void;
	right?: ReactNode;
}) {
	const { theme, isDark } = useTheme();
	const top = useTopInset();
	return (
		<View style={{ paddingTop: top + 8, paddingHorizontal: 20, backgroundColor: theme.background }}>
			<Clock light={isDark} />
			<View style={{ flexDirection: "row", alignItems: "center", minHeight: 44, gap: 10 }}>
				{onBack && <BackButton color={theme.text} onPress={onBack} />}
				<Text
					style={[styles.title, styles.pageTitle, { color: theme.text, flex: 1 }]}
					accessibilityRole="header"
					numberOfLines={1}
					adjustsFontSizeToFit
				>
					{title}
				</Text>
				{right}
			</View>
			{nav}
		</View>
	);
}

/** A quiet way to a deeper page, in the header. */
export function HeaderLink({ label, onPress }: { label: string; onPress: () => void }) {
	const { theme } = useTheme();
	return (
		<Pressable onPress={onPress} hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }} style={{ paddingLeft: 6 }} accessibilityRole="button">
			<Text style={{ fontSize: 15, fontWeight: "600", color: theme.primary }}>{label}</Text>
		</Pressable>
	);
}

function BackButton({ color, onPress }: { color: string; onPress: () => void }) {
	return (
		<Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={{ marginLeft: -6 }}>
			<Svg width={28} height={28} viewBox="0 0 28 28">
				<Path d="M17.5 5.5L9 14L17.5 22.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
			</Svg>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	title: {
		fontFamily: BLOOM_DISPLAY,
		fontSize: 30,
		lineHeight: 34,
		letterSpacing: -0.9,
		color: "#FFFFFF",
		includeFontPadding: false,
	},
	pageTitle: { fontSize: 25, lineHeight: 30 },
	subtitle: { fontSize: 15, lineHeight: 21, color: "#FFFFFF", opacity: 0.92, marginTop: 4 },
});
