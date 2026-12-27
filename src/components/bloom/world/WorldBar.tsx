import AddTransactionModal from "@/src/components/finance/AddTransactionModal";
import { useSubscriptionCheck } from "@/src/components/PremiumFeatureGate";
import { PressableScale } from "@/src/components/PressableScale";
import { useBloomUi } from "@/src/context/bloomUiStore";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { Theme, useColors } from "@/src/context/themeContext";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { BackHandler, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
	FadeIn,
	FadeOut,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withDelay,
	withSpring,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { MyCharacterAvatar } from "../CharacterArt";
import { petalPath } from "../LotusBloom";

export const BAR_HEIGHT = 62;
const HEIGHT = BAR_HEIGHT;
const PETAL_W = 54;
const PETAL_L = 176;
const SPRING = { damping: 17, stiffness: 240, mass: 1, reduceMotion: ReduceMotion.System };

const PLACES = [
	{ path: "/", route: "/(tabs)", module: "habits", label: "Habits", icon: "leaf" },
	{ path: "/workout", route: "/(tabs)/workout", module: "workout", label: "Fitness", icon: "barbell" },
	{ path: "/finance", route: "/(tabs)/finance", module: "finance", label: "Money", icon: "wallet" },
] as const;
const CALM = { path: "/calm", route: "/(tabs)/calm", module: null, label: "Calm", icon: "flower" } as const;

/** The pages the bar stays on. */
export const hasBar = (pathname: string) => ["/profile", CALM.path].includes(pathname) || PLACES.some((p) => p.path === pathname);

/**
 * One bar for the whole app: the modules in the order set in Settings, you, and
 * one button to add anything. When a switched-off module would leave the two
 * sides uneven, Calm takes the free spot, so the lotus stays in the middle.
 */
export function WorldBar() {
	const theme = useColors();
	const router = useRouter();
	const pathname = usePathname();
	const enabled = useModuleStore((s) => s.enabledModules);
	const order = useModuleStore((s) => s.moduleOrder);
	const [open, setOpen] = useState(false);
	const [typing, setTyping] = useState(false);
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

	const add = [
		{ key: "habit", module: "habits", label: "Habit", icon: "leaf", color: theme.primary, run: () => (setIntent("habit"), router.navigate("/(tabs)" as any)) },
		{ key: "workout", module: "workout", label: "Workout", icon: "barbell", color: theme.warning, run: () => (setIntent("workout"), router.navigate("/(tabs)/workout" as any)) },
		{ key: "expense", module: "finance", label: "Spent", icon: "arrow-up", color: theme.error, run: () => setMoney("expense") },
		{ key: "income", module: "finance", label: "Earned", icon: "arrow-down", color: theme.success, run: () => setMoney("income") },
	]
		.filter((a) => enabled.includes(a.module as any))
		.sort((a, b) => rank(a.module) - rank(b.module));

	const item = (p: { path: string; route: string; label: string }, icon: React.ReactNode, on: boolean) => (
		<Pressable
			key={p.path}
			style={s.item}
			onPress={() => {
				setOpen(false);
				if (on) goHome(p.path);
				else router.navigate(p.route as any);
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
					{open && (
						<Animated.View
							entering={FadeIn.duration(160)}
							exiting={FadeOut.duration(140)}
							style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]}
						>
							<Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close" />
						</Animated.View>
					)}
					<View style={s.bar} accessibilityRole="tablist">
						{items.slice(0, half)}
						<View style={s.gap} />
						{items.slice(half)}
					</View>
					<View style={s.dock} pointerEvents="box-none">
						{open &&
							add.map((a, i) => (
								<AddPetal
									key={a.key}
									action={a}
									index={i}
									angle={add.length === 1 ? 0 : -57 + (114 * i) / (add.length - 1)}
									theme={theme}
									onPress={() => {
										setOpen(false);
										a.run();
									}}
								/>
							))}
						{add.length > 0 && <LotusButton open={open} theme={theme} onPress={() => setOpen((o) => !o)} />}
					</View>
				</>
			)}
			<MoneySheet type={money} theme={theme} onClose={() => setMoney(null)} />
		</>
	);
}

/** The logo's lotus, holding a plus. Opens into the add petals. */
function LotusButton({ open, theme, onPress }: { open: boolean; theme: Theme; onPress: () => void }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withSpring(open ? 1 : 0, SPRING);
	}, [open, t]);
	const plus = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 45}deg` }] }));
	const ink = readableOn(theme.primary) === "#FFFFFF" ? "#FFFFFF" : mix(theme.primary, "#000000", 0.78);
	return (
		<PressableScale
			onPress={onPress}
			style={{ width: 72, height: 66, alignItems: "center" }}
			accessibilityRole="button"
			accessibilityState={{ expanded: open }}
			accessibilityLabel={open ? "Close add menu" : "Add something"}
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

function AddPetal({
	action,
	index,
	angle,
	theme,
	onPress,
}: {
	action: { label: string; icon: string; color: string };
	index: number;
	angle: number;
	theme: Theme;
	onPress: () => void;
}) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(index * 28, withSpring(1, SPRING));
	}, [index, t]);
	const style = useAnimatedStyle(() => ({
		opacity: Math.min(1, t.value * 2),
		transform: [{ rotate: `${angle * t.value}deg` }, { scale: 0.3 + 0.7 * t.value }],
	}));
	const ink = readableOn(action.color) === "#FFFFFF" ? "#FFFFFF" : mix(action.color, "#000000", 0.78);
	return (
		// Only the wide end takes touches: the petals overlap towards the base.
		<Animated.View style={[petal.box, style]} pointerEvents="box-none">
			<Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add: ${action.label}`} style={{ height: PETAL_L * 0.66 }}>
				<Svg width={PETAL_W * 2} height={PETAL_L} style={StyleSheet.absoluteFill}>
					<Path d={petalPath(PETAL_W, PETAL_L)} fill={action.color} stroke={theme.background} strokeWidth={3} />
				</Svg>
				<View style={[petal.face, { transform: [{ rotate: `${-angle}deg` }] }]}>
					<Ionicons name={action.icon as any} size={24} color={ink} />
					<Text style={{ fontSize: 13, fontWeight: "700", color: ink, marginTop: 3 }}>{action.label}</Text>
				</View>
			</Pressable>
		</Animated.View>
	);
}

const petal = StyleSheet.create({
	box: { position: "absolute", bottom: 20, width: PETAL_W * 2, height: PETAL_L, transformOrigin: "50% 100%" },
	face: { position: "absolute", top: 44, left: 0, right: 0, alignItems: "center" },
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
		dock: { position: "absolute", bottom: 10, left: 0, right: 0, alignItems: "center", justifyContent: "flex-end", height: PETAL_L + 40 },
		me: { borderWidth: 1.5, borderColor: "transparent", borderRadius: 9, padding: 0 },
	});

