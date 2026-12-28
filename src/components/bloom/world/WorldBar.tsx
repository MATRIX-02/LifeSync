import { BackHandler } from "@/src/utils/back";
import AddTransactionModal from "@/src/components/finance/AddTransactionModal";
import { useSubscriptionCheck } from "@/src/components/PremiumFeatureGate";
import { PressableScale } from "@/src/components/PressableScale";
import { useBloomUi } from "@/src/context/bloomUiStore";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { Theme, useColors } from "@/src/context/themeContext";
import { PlaceId, PLACES as PAINTINGS } from "@/src/data/habitPlaces";
import { labelOn, mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
	FadeIn,
	FadeOut,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withDelay,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import Svg, { ClipPath, Defs, G, Image as SvgImage, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { MyCharacterAvatar } from "../CharacterArt";
import { textScaleFor, useDisplayPrefsStore } from "@/src/context/displayPrefsStore";
import { petalPath } from "../LotusBloom";
import { fitFace, Pollen, useSway } from "./petalFace";

export const BAR_HEIGHT = 62;
const HEIGHT = BAR_HEIGHT;
/** Where the petals grow from, above the bottom of the screen. */
const ROOT = 30;
const SPRING = { damping: 17, stiffness: 240, mass: 1, reduceMotion: ReduceMotion.System };

const PLACES = [
	{ path: "/", route: "/(tabs)", module: "habits", label: "Habits", icon: "leaf" },
	{ path: "/workout", route: "/(tabs)/workout", module: "workout", label: "Fitness", icon: "barbell" },
	{ path: "/finance", route: "/(tabs)/finance", module: "finance", label: "Money", icon: "wallet" },
] as const;
const CALM = { path: "/calm", route: "/(tabs)/calm", module: null, label: "Calm", icon: "flower" } as const;

/** The places on the bar that are always there. */
export const TABS: string[] = [...PLACES.map((p) => p.path), "/profile"];

/** The pages the bar stays on. */
export const hasBar = (pathname: string) => ["/profile", CALM.path, "/read"].includes(pathname) || PLACES.some((p) => p.path === pathname);

/**
 * One bar for the whole app: the modules in the order set in Settings, you, and
 * one button for everything there is to add or do. When a switched-off module would leave the two
 * sides uneven, Calm takes the free spot, so the lotus stays in the middle.
 */
export function WorldBar() {
	const theme = useColors();
	const router = useRouter();
	const here = usePathname();
	/** Lights up at the tap itself; the page follows a moment later. */
	const [going, setGoing] = useState<string | null>(null);
	useEffect(() => setGoing(null), [here]);
	const pathname = going ?? here;
	const enabled = useModuleStore((s) => s.enabledModules);
	const order = useModuleStore((s) => s.moduleOrder);
	const [open, setOpen] = useState(false);
	/** Stays a moment longer than `open`, so the petals can fold back in. */
	const [shown, setShown] = useState(false);
	const [typing, setTyping] = useState(false);
	const { width } = useWindowDimensions();
	const { money, setMoney, setIntent, goHome } = useBloomUi();
	const s = createStyles(theme);

	useEffect(() => {
		const show = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
		const hide = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
		return () => {
			show.remove();
			hide.remove();
		};
	}, []);
	useEffect(() => {
		if (open) return setShown(true);
		const timer = setTimeout(() => setShown(false), 190);
		return () => clearTimeout(timer);
	}, [open]);
	useEffect(() => {
		if (!open) return;
		const sub = BackHandler.addEventListener("hardwareBackPress", () => {
			setOpen(false);
			return true;
		});
		return () => sub.remove();
	}, [open]);

	const rank = (module: string) => order.indexOf(module as any);
	const on = PLACES.filter((p) => enabled.includes(p.module)).sort((a, b) => rank(a.module) - rank(b.module));
	const places = on.length % 2 ? on : [...on, CALM];
	const visible = hasBar(pathname);

	// Two rings: what you write down stands at the back, what you sit down to in front.
	const back: Action[] = [
		{ key: "habit", module: "habits", label: "Habit", icon: "leaf", place: "path", color: theme.primary, run: () => (setIntent("habit"), router.navigate("/(tabs)" as any)) },
		{ key: "workout", module: "workout", label: "Workout", icon: "barbell", place: "weights", color: theme.warning, run: () => (setIntent("workout"), router.navigate("/(tabs)/workout" as any)) },
		{ key: "meal", module: "workout", label: "Meal", icon: "restaurant", place: "meal", color: theme.success, run: () => (setIntent("meal"), router.navigate("/(tabs)/workout" as any)) },
		{ key: "expense", module: "finance", label: "Spent", icon: "arrow-up", place: "coins", color: theme.error, run: () => setMoney("expense") },
		{ key: "income", module: "finance", label: "Earned", icon: "arrow-down", place: "plants", color: theme.success, run: () => setMoney("income") },
	]
		.filter((a) => enabled.includes(a.module as any))
		.sort((a, b) => rank(a.module) - rank(b.module)) as Action[];
	const front: Action[] = [
		{ key: "calm", label: "Breathe", icon: "flower", place: "zen", color: theme.info, run: () => router.navigate(CALM.route as any) },
		{ key: "read", label: "Read", icon: "book", place: "books", color: theme.warning, run: () => router.navigate("/(tabs)/read" as any) },
		...(enabled.includes("workout")
			? [{ key: "water", label: "Water", icon: "water", place: "glass", color: theme.info, run: () => (setIntent("water"), router.navigate("/(tabs)/workout" as any)) } as Action]
			: []),
	];
	const petals = lotusOf(back, front, width);

	const item = (p: { path: string; route: string; label: string }, icon: React.ReactNode, on: boolean) => (
		<Pressable
			key={p.path}
			style={s.item}
			onPress={() => {
				setOpen(false);
				if (on) goHome(p.path);
				else {
					setGoing(p.path);
					requestAnimationFrame(() => router.navigate(p.route as any));
				}
			}}
			accessibilityRole="tab"
			accessibilityState={{ selected: on }}
			accessibilityLabel={p.label}
		>
			{icon}
			<Text style={[s.label, on && { color: theme.text, fontWeight: "700" }]}>{p.label}</Text>
		</Pressable>
	);

	const half = (places.length + 1) / 2;
	const items = [
		...places.map((p) =>
			item(
				p,
				<Ionicons
					name={(pathname === p.path ? p.icon : `${p.icon}-outline`) as any}
					size={22}
					color={pathname === p.path ? theme.primary : theme.textMuted}
				/>,
				pathname === p.path,
			),
		),
		item(
			{ path: "/profile", route: "/(tabs)/profile", label: "You" },
			<View style={[s.me, pathname === "/profile" && { borderColor: theme.primary }]}>
				<MyCharacterAvatar size={22} />
			</View>,
			pathname === "/profile",
		),
	];

	return (
		<>
			{visible && !typing && (
				<>
					{shown && (
						<Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
							<Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
								<Defs>
									<RadialGradient id="lotusNight" cx="50%" cy="100%" rx="95%" ry="52%">
										<Stop offset={0} stopColor={mix(theme.primary, "#0B1026", 0.45)} stopOpacity={0.97} />
										<Stop offset={1} stopColor="#070B1C" stopOpacity={0.86} />
									</RadialGradient>
								</Defs>
								<Rect width="100%" height="100%" fill="url(#lotusNight)" />
							</Svg>
							<Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close" />
						</Animated.View>
					)}
					<View style={s.bar} accessibilityRole="tablist">
						{items.slice(0, half)}
						<View style={s.gap} />
						{items.slice(half)}
					</View>
					<View style={s.dock} pointerEvents="box-none">
						{shown && <Pollen open={open} color={theme.primary} />}
						{shown &&
							petals.map((p, i) => (
								<AddPetal
									key={p.action.key}
									{...p}
									index={i}
									open={open}
									onPress={() => {
										setOpen(false);
										p.action.run();
									}}
								/>
							))}
						<View style={{ zIndex: 2000 }}>
							<LotusButton open={open} theme={theme} onPress={() => setOpen((o) => !o)} />
						</View>
					</View>
				</>
			)}
			<MoneySheet type={money} theme={theme} onClose={() => setMoney(null)} />
		</>
	);
}

/** The logo's lotus, holding a plus. Opens into the painted petals. */
function LotusButton({ open, theme, onPress }: { open: boolean; theme: Theme; onPress: () => void }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withSpring(open ? 1 : 0, SPRING);
	}, [open, t]);
	const plus = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 45}deg` }] }));
	const ink = labelOn(theme.primary) === "#FFFFFF" ? "#FFFFFF" : mix(theme.primary, "#000000", 0.78);
	return (
		<PressableScale
			onPress={onPress}
			style={{ width: 72, height: 66, alignItems: "center" }}
			accessibilityRole="button"
			accessibilityState={{ expanded: open }}
			accessibilityLabel={open ? "Close the menu" : "Add or do something"}
		>
			<Svg width={72} height={66} viewBox="0 0 72 66">
				<Path d="M36 62C12 62 2 46 0 26C16 28 30 40 36 62Z" fill={mix(theme.primary, theme.background, 0.45)} />
				<Path d="M36 62C60 62 70 46 72 26C56 28 42 40 36 62Z" fill={mix(theme.primary, theme.background, 0.45)} />
				<Path d="M36 62C16 54 10 32 14 10C30 18 38 38 36 62Z" fill={mix(theme.primary, theme.background, 0.2)} />
				<Path d="M36 62C56 54 62 32 58 10C42 18 34 38 36 62Z" fill={mix(theme.primary, theme.background, 0.2)} />
				<Path d="M36 64C16 50 16 22 36 2C56 22 56 50 36 64Z" fill={theme.primary} />
			</Svg>
			<Animated.View style={[{ position: "absolute", top: 24 }, plus]}>
				<Ionicons name="add" size={26} color={ink} />
			</Animated.View>
		</PressableScale>
	);
}

interface Action {
	key: string;
	module?: string;
	label: string;
	icon: string;
	/** The painting on its petal. */
	place: PlaceId;
	color: string;
	run: () => void;
}
interface Petal {
	action: Action;
	/** Degrees from straight up. */
	angle: number;
	length: number;
	/** Half its width. */
	w: number;
	/** Where its words may be, from the tip. Those at the back stay clear of the front ring. */
	face: [number, number];
}

/** A tall ring at the back and a short one in front, spread to fit the phone. */
function lotusOf(back: Action[], front: Action[], width: number): Petal[] {
	const reach = Math.min(width, 440) / 2 - 8;
	const spread = (n: number, most: number, step: number) => Math.min(most, ((n - 1) * step) / 2);
	const ring = (list: Action[], most: number, step: number, length: number, w: number, face: [number, number]) => {
		const side = spread(list.length, most, step);
		return list.map((action, i) => ({ action, angle: list.length === 1 ? 0 : -side + (2 * side * i) / (list.length - 1), length, w, face }));
	};
	const tall = Math.min(236, reach / Math.sin((62 * Math.PI) / 180));
	// Alone, the front ring is the whole flower.
	return back.length ? [...ring(back, 62, 34, tall, tall * 0.29, [0.18, 0.32]), ...ring(front, 52, 52, tall * 0.6, tall * 0.25, [0.32, 0.46])]
		: ring(front, 50, 50, tall * 0.8, tall * 0.3, [0.3, 0.5]);
}

/** One petal, painted with the place it leads to. */
function AddPetal({ action, angle, length, w, face, index, open, onPress }: Petal & { index: number; open: boolean; onPress: () => void }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = open ? withDelay(index * 24, withSpring(1, SPRING)) : withTiming(0, { duration: 170, reduceMotion: ReduceMotion.System });
	}, [index, open, t]);
	const sway = useSway(index, open);
	const press = useSharedValue(0);
	const style = useAnimatedStyle(() => ({
		opacity: Math.min(1, t.value * 2),
		transform: [{ rotate: `${(angle + sway.value) * t.value}deg` }, { scale: (0.3 + 0.7 * t.value) * (1 + 0.06 * press.value) }],
	}));
	const textScale = textScaleFor(useDisplayPrefsStore((st) => st.textSize));
	const fit = useMemo(() => fitFace(w, length, angle, action.label, face, textScale), [w, length, angle, action.label, face, textScale]);
	const outline = petalPath(w, length);
	// The painting and the words stay upright on a leaning petal.
	const middle = fit.y;
	const size = length * 0.92;
	const id = `petal-${action.key}`;
	return (
		// The short ones stand in front, and in each ring the middle one.
		// Only the wide end takes touches: the petals overlap towards the base.
		<Animated.View style={[petal.box, { width: w * 2, height: length, zIndex: Math.round((300 - length) * 4 - Math.abs(angle)) }, style]} pointerEvents={open ? "box-none" : "none"}>
			<Pressable
				onPress={onPress}
				onPressIn={() => (press.value = withSpring(1, SPRING))}
				onPressOut={() => (press.value = withSpring(0, SPRING))}
				accessibilityRole="button"
				accessibilityLabel={action.label}
				style={{ height: length * 0.66 }}>
				<Svg width={w * 2} height={length} style={{ position: "absolute" }}>
					<Defs>
						<ClipPath id={`${id}-cut`}>
							<Path d={outline} />
						</ClipPath>
						<LinearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1">
							<Stop offset={0} stopColor="#070B1C" stopOpacity={0.12} />
							<Stop offset={0.36} stopColor="#070B1C" stopOpacity={0.62} />
							<Stop offset={0.62} stopColor={mix(action.color, "#070B1C", 0.45)} stopOpacity={0.85} />
							<Stop offset={1} stopColor={mix(action.color, "#070B1C", 0.25)} stopOpacity={1} />
						</LinearGradient>
					</Defs>
					<G clipPath={`url(#${id}-cut)`}>
						<Rect width={w * 2} height={length} fill={mix(action.color, "#0B1026", 0.6)} />
						<SvgImage
							href={PAINTINGS[action.place].day}
							x={w - size / 2}
							y={middle - size * 0.54}
							width={size}
							height={size}
							preserveAspectRatio="xMaxYMid slice"
							transform={`rotate(${-angle} ${w} ${middle})`}
						/>
						<Rect width={w * 2} height={length} fill={`url(#${id}-shade)`} />
					</G>
					<Path d={outline} fill="none" stroke={mix(action.color, "#FFFFFF", 0.45)} strokeWidth={2.5} />
				</Svg>
				<View style={[petal.face, { top: middle - 24, transform: [{ rotate: `${-angle}deg` }, { scale: fit.scale }] }]}>
					<Ionicons name={action.icon as any} size={23} color="#FFFFFF" />
					<Text style={petal.word} allowFontScaling={false} numberOfLines={1}>{action.label}</Text>
				</View>
			</Pressable>
		</Animated.View>
	);
}

const petal = StyleSheet.create({
	box: { position: "absolute", bottom: ROOT - 10, transformOrigin: "50% 100%" },
	face: { position: "absolute", left: -30, right: -30, height: 48, alignItems: "center", justifyContent: "center" },
	word: { fontSize: 13.5, fontWeight: "700", color: "#FFFFFF", marginTop: 2, textShadowColor: "#070B1C", textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
});

/** The money form, over whichever screen you were on. */
function MoneySheet({ type, theme, onClose }: { type: "expense" | "income" | null; theme: Theme; onClose: () => void }) {
	const router = useRouter();
	const currency = useFinanceStore((s) => s.currency);
	const transactions = useFinanceStore((s) => s.transactions);
	const check = useSubscriptionCheck();
	const month = new Date().toISOString().slice(0, 7);
	const [last, setLast] = useState<"expense" | "income">("expense");
	useEffect(() => {
		if (type) setLast(type);
	}, [type]);
	return (
		<AddTransactionModal
			visible={!!type}
			onClose={onClose}
			theme={theme}
			currency={currency}
			initialType={type ?? last}
			onAddAccount={() => {
				onClose();
				router.navigate("/(tabs)/finance" as any);
			}}
			subscriptionCheck={check}
			currentMonthTransactionCount={type ? transactions.filter((t) => String(t.date).startsWith(month)).length : 0}
		/>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		bar: {
			height: HEIGHT,
			flexDirection: "row",
			alignItems: "center",
			paddingHorizontal: 6,
			backgroundColor: theme.surface,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: theme.border,
		},
		item: { flex: 1, height: HEIGHT, alignItems: "center", justifyContent: "center", gap: 3 },
		label: { fontSize: 11.5, fontWeight: "500", color: theme.textSecondary },
		gap: { width: 76 },
		dock: { position: "absolute", bottom: 10, left: 0, right: 0, alignItems: "center", justifyContent: "flex-end", height: 290 },
		me: { borderWidth: 1.5, borderColor: "transparent", borderRadius: 9, padding: 0 },
	});

