import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useColors } from "@/src/context/themeContext";
import { useFinanceCategories } from "@/src/hooks/useFinanceCategories";
import { monthMoney } from "@/src/services/game/money";
import { Account } from "@/src/types/finance";
import { mix, readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useEffect, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
	cancelAnimation,
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";
import { petalPath } from "../LotusBloom";
import { Head } from "../train/BloomTrain";
import { Water } from "../world/Water";
import { World } from "../world/World";

/** Where the surface sits when the month is untouched, and when it's spent. */
const FULL = 262;
const EMPTY = 420;
/** The page starts just under the surface, so it rises and falls with it. */
const UNDER = 26;

interface Props {
	nav: ReactNode;
	/** Payments waiting for review, load errors. */
	notice?: ReactNode;
	currency: string;
	hidden: boolean;
	onToggleHidden: () => void;
	onActivity: () => void;
	onBudgets: () => void;
	onSplit: () => void;
	onReports: () => void;
	onCoach: () => void;
	onAddAccount: () => void;
	onEditAccount: (account: Account) => void;
	onDeleteAccount: (account: Account) => void;
	refreshing: boolean;
	onRefresh: () => void;
}

const ACCOUNT_ICON: Record<Account["type"], string> = {
	cash: "cash-outline",
	bank: "business-outline",
	credit_card: "card-outline",
	wallet: "wallet-outline",
	investment: "trending-up-outline",
};

/** Money Hub as a pond: the water is what you have left, the stones are where it went. */
export function BloomMoney(p: Props) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const { transactions, budgets, accounts, getNetWorth, getUpcomingBills } = useFinanceStore();
	const categories = useFinanceCategories();
	const month = useMemo(() => monthMoney(transactions, budgets), [transactions, budgets]);
	const money = (n: number) => (p.hidden ? "••••" : `${n < 0 ? "−" : ""}${p.currency}${Math.round(Math.abs(n)).toLocaleString("en-IN")}`);

	const title = month.source === "none" ? money(getNetWorth()) : money(month.left);
	const short = month.source !== "none" && month.left < 0;
	const subtitle =
		month.source === "none"
			? "In all your accounts. Set a budget to see what's left each month."
			: short
				? month.source === "budget"
					? "Past this month's budget"
					: "More went out than came in this month"
				: `Left ${month.source === "budget" ? "in your budgets" : "of this month's income"}, about ${money(month.perDay)} a day`;

	const stones = useMemo(() => {
		const from = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
		const by = new Map<string, number>();
		for (const t of transactions) if (t.type === "expense" && String(t.date).startsWith(from)) by.set(t.category, (by.get(t.category) ?? 0) + t.amount);
		return [...by].sort((a, b) => b[1] - a[1]).slice(0, 6);
	}, [transactions]);
	const heaviest = stones[0]?.[1] ?? 1;

	const bills = getUpcomingBills(7);
	const recent = transactions.slice(0, 4);
	const tone = short ? theme.error : month.level < 0.2 ? theme.warning : theme.primary;

	const surface = Math.round(EMPTY - (EMPTY - FULL) * month.level);

	return (
		<World
			scene="pond"
			edge="none"
			height={surface + UNDER}
			title={title}
			subtitle={subtitle}
			nav={p.nav}
			refreshing={p.refreshing}
			onRefresh={p.onRefresh}
			corner={
				<Pressable onPress={p.onToggleHidden} style={styles.eye} accessibilityRole="button" accessibilityLabel={p.hidden ? "Show amounts" : "Hide amounts"}>
					<Ionicons name={p.hidden ? "eye-off-outline" : "eye-outline"} size={23} color="#FFFFFF" />
				</Pressable>
			}
			stage={() => <Level surface={surface} level={month.level} tone={tone} width={width} label={month.source === "none" ? "" : `${Math.round(month.level * 100)} percent of the month's money left`} />}
		>
			{p.notice}
			<View style={styles.flow}>
				<Flow label="In this month" value={money(month.income)} icon="arrow-down" color={theme.success} />
				<Flow label="Out this month" value={money(month.spent)} icon="arrow-up" color={theme.error} />
			</View>

			{stones.length > 0 && (
				<>
					<Head text="Where it went" action="Budgets" onAction={p.onBudgets} />
					<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bed}>
						{stones.map(([key, amount], i) => {
							const info = categories.getInfo("expense", key);
							const budget = month.budgets.find((b) => b.budget.category === key);
							const over = !!budget && budget.spent > budget.limit;
							const size = 54 + 62 * Math.sqrt(amount / heaviest);
							return (
								<Pressable key={key} onPress={p.onActivity} style={{ alignItems: "center", width: Math.max(size, 92) }} accessibilityRole="button" accessibilityLabel={`${info.name}, ${money(amount)}${over ? ", over budget" : ""}`}>
									<View style={{ height: 120, justifyContent: "flex-end" }}>
										<Stone size={size} color={info.color} ground={theme.background} seed={i}>
											<Ionicons name={info.icon as any} size={size * 0.3} color={readableOn(info.color) === "#FFFFFF" ? "#FFFFFF" : mix(info.color, "#000000", 0.75)} />
										</Stone>
									</View>
									<Text style={[styles.stoneName, { color: theme.text }]} numberOfLines={1}>
										{info.name}
									</Text>
									<Text style={[styles.meta, { color: over ? theme.error : theme.textSecondary, fontWeight: over ? "700" : "400" }]}>
										{over ? `${money(budget.spent - budget.limit)} over` : money(amount)}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>
				</>
			)}

			{bills.length > 0 && (
				<>
					<Head text="Coming up" action="All bills" onAction={p.onBudgets} />
					{bills.slice(0, 3).map((bill) => {
						const days = Math.max(0, Math.ceil((new Date(bill.dueDate).getTime() - Date.now()) / 86400000));
						return (
							<View key={bill.id} style={styles.row}>
								<Text style={[styles.when, { color: days <= 1 ? theme.warning : theme.textSecondary }]}>{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`}</Text>
								<Text style={[styles.name, { color: theme.text, flex: 1 }]} numberOfLines={1}>
									{bill.name}
								</Text>
								<Text style={[styles.amount, { color: theme.text }]}>{money(bill.amount)}</Text>
							</View>
						);
					})}
				</>
			)}

			<Head text="Your accounts" action="Add" onAction={p.onAddAccount} />
			{accounts.map((a) => {
				const card = a.type === "credit_card";
				return (
					<PressableScale
						key={a.id}
						onPress={() => p.onEditAccount(a)}
						onLongPress={() => p.onDeleteAccount(a)}
						pressedScale={0.98}
						style={styles.row}
						accessibilityRole="button"
						accessibilityLabel={`${a.name}, ${money(card ? (a.creditLimit || 0) - (a.creditUsed || 0) : a.balance)}`}
						accessibilityHint="Tap to edit, hold to delete"
					>
						<Ionicons name={ACCOUNT_ICON[a.type] as any} size={23} color={mix(a.color, theme.text, 0.15)} />
						<View style={{ flex: 1 }}>
							<Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
								{a.name}
							</Text>
							{(card || !!a.linkedDigits?.length) && (
								<Text style={[styles.meta, { color: theme.textSecondary }]}>
									{[card ? `of ${money(a.creditLimit || 0)} limit` : null, a.linkedDigits?.length ? `ends ${a.linkedDigits[0]}` : null].filter(Boolean).join(", ")}
								</Text>
							)}
						</View>
						<Text style={[styles.amount, { color: theme.text }]}>{money(card ? (a.creditLimit || 0) - (a.creditUsed || 0) : a.balance)}</Text>
					</PressableScale>
				);
			})}
			{accounts.length === 0 && <Text style={[styles.empty, { color: theme.textSecondary }]}>Add an account to start tracking. Cash counts too.</Text>}

			{recent.length > 0 && (
				<>
					<Head text="Latest" action="All activity" onAction={p.onActivity} />
					{recent.map((t) => {
						const info = categories.getInfo(t.type, t.category);
						const inflow = t.type === "income" || t.amount < 0;
						return (
							<View key={t.id} style={styles.row}>
								<Ionicons name={(info?.icon as any) || "ellipse-outline"} size={21} color={mix(info?.color || theme.primary, theme.text, 0.15)} />
								<View style={{ flex: 1 }}>
									<Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
										{t.description || info?.name || t.category}
									</Text>
								</View>
								<Text style={[styles.amount, { color: inflow ? theme.success : theme.text }]}>
									{t.type === "transfer" && !inflow ? "" : inflow ? "+" : "−"}
									{money(Math.abs(t.amount))}
								</Text>
							</View>
						);
					})}
				</>
			)}

			<Head text="More" />
			{(
				[
					["Split with friends", "people-outline", p.onSplit],
					["Reports", "stats-chart-outline", p.onReports],
					["Money coach", "sparkles-outline", p.onCoach],
				] as const
			).map(([label, icon, run]) => (
				<PressableScale key={label} onPress={run} pressedScale={0.98} style={styles.row} accessibilityRole="button">
					<Ionicons name={icon} size={23} color={theme.primary} />
					<Text style={[styles.name, { color: theme.text, flex: 1 }]}>{label}</Text>
					<Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
				</PressableScale>
			))}
		</World>
	);
}

/** The water over the picture. The page below is the same water, so the level is the page's own edge. */
function Level({ surface: at, level, tone, width, label }: { surface: number; level: number; tone: string; width: number; label: string }) {
	const theme = useColors();
	const y = useSharedValue(at + 90);
	const bob = useSharedValue(0);
	useEffect(() => {
		y.value = withSpring(at, { damping: 16, stiffness: 46, mass: 1.1, reduceMotion: ReduceMotion.System });
	}, [at, y]);
	useEffect(() => {
		bob.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.System }), -1, true);
		return () => cancelAnimation(bob);
	}, [bob]);
	const surface = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
	const float = useAnimatedStyle(() => ({ transform: [{ translateY: y.value - 58 + bob.value * 6 }, { rotate: `${-3 + bob.value * 6}deg` }] }));
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={!!label} accessibilityLabel={label}>
			<View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: at + UNDER }}>
				<Animated.View style={[{ position: "absolute", left: width * 0.7 }, float]}>
					<FloatingLotus color={tone} open={0.35 + 0.65 * level} />
				</Animated.View>
				<Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height: at + UNDER }, surface]}>
					<Water width={width} color={theme.background} back={mix(tone, theme.background, 0.35)} />
				</Animated.View>
			</View>
		</View>
	);
}

/** Wide open when the month is young, closing as the water drops. */
function FloatingLotus({ color, open }: { color: string; open: number }) {
	const petals = [-68, 68, -42, 42, -18, 18, 0];
	return (
		<Svg width={96} height={72} viewBox="-48 -66 96 72">
			{petals.map((a, i) => (
				<G key={a} rotation={a * open} originX={0} originY={0}>
					<Path d={petalPath(13, 52)} transform="translate(-13 -52)" fill={mix(color, "#FFFFFF", 0.12 + i * 0.07)} stroke={mix(color, "#0A0F22", 0.55)} strokeWidth={1.8} />
				</G>
			))}
		</Svg>
	);
}

const STONES = [
	"M12 58C2 40 10 16 32 8C54 0 84 6 94 28C102 46 98 70 82 82C62 94 24 82 12 58Z",
	"M8 48C6 24 26 6 52 6C78 6 98 24 94 50C92 74 70 90 46 86C24 84 10 70 8 48Z",
	"M14 66C0 48 8 22 28 12C50 2 82 10 92 32C100 52 90 78 66 86C46 92 26 84 14 66Z",
];

function Stone({ size, color, ground, seed, children }: { size: number; color: string; ground: string; seed: number; children: ReactNode }) {
	const d = STONES[seed % STONES.length];
	return (
		<View style={{ width: size, height: size * 0.92, alignItems: "center", justifyContent: "center" }}>
			<Svg width={size} height={size * 0.92} viewBox="0 0 102 94" style={StyleSheet.absoluteFill}>
				<Path d={d} fill={mix(color, "#0A0F22", 0.42)} />
				<Path d={d} transform="translate(5 1) scale(0.92 0.88)" fill={color} />
				<Path d="M24 26C36 14 58 12 72 20C58 18 40 22 28 34Z" fill={mix(color, "#FFFFFF", 0.55)} opacity={0.7} />
			</Svg>
			{children}
		</View>
	);
}

function Flow({ label, value, icon, color }: { label: string; value: string; icon: "arrow-up" | "arrow-down"; color: string }) {
	const theme = useColors();
	return (
		<View style={{ flex: 1 }}>
			<View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
				<Ionicons name={icon} size={16} color={color} />
				<Text style={{ fontSize: 14, color: theme.textSecondary }}>{label}</Text>
			</View>
			<Text style={[styles.flowValue, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
				{value}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	eye: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginTop: -4 },
	flow: { flexDirection: "row", gap: 20, paddingHorizontal: 20, paddingTop: 4 },
	flowValue: { fontFamily: BLOOM_DISPLAY, fontSize: 25, lineHeight: 32, letterSpacing: -0.7, marginTop: 2 },
	bed: { paddingHorizontal: 16, gap: 10, alignItems: "flex-end" },
	stoneName: { fontSize: 15, fontWeight: "600", marginTop: 8 },
	meta: { fontSize: 14, lineHeight: 20, fontVariant: ["tabular-nums"] },
	row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 54, paddingHorizontal: 20 },
	when: { width: 76, fontSize: 14, fontWeight: "600" },
	name: { fontSize: 16, fontWeight: "600" },
	amount: { fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
	empty: { paddingHorizontal: 20, fontSize: 15, lineHeight: 22 },
});
