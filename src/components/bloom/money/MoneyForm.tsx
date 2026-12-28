import { LineField, Pick, SheetButton, SheetClose, SheetLabel, SheetPage } from "@/src/components/bloom/sheet";
import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useColors } from "@/src/context/themeContext";
import type { PaymentMethod, TransactionType } from "@/src/types/finance";
import { labelOn, mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const TYPES: { key: TransactionType; label: string }[] = [
	{ key: "expense", label: "Spent" },
	{ key: "income", label: "Earned" },
	{ key: "transfer", label: "Moved" },
];
const PAID: Record<string, string> = { upi: "UPI", cash: "Cash", credit_card: "Credit card", debit_card: "Debit card", net_banking: "Net banking", wallet: "Wallet" };
const FEW = 8;
const WAVE = 26;

interface Account {
	id: string;
	name: string;
	color: string;
	type: string;
}

/** Writing down money in Bloom: the amount floats on the pond, and the water takes the colour of what happened. */
export function MoneyForm(p: {
	visible: boolean;
	onClose: () => void;
	editing: boolean;
	saving: boolean;
	onSave: () => void;
	currency: string;
	type: TransactionType;
	onType: (type: TransactionType) => void;
	amount: string;
	onAmount: (amount: string) => void;
	description: string;
	onDescription: (text: string) => void;
	when: Date;
	onPickWhen: (mode: "date" | "time") => void;
	/** The phone's own date picker, while it's open. */
	picker: ReactNode;
	categories: { key: string; name: string; icon: string; color: string }[];
	category: string;
	onCategory: (key: string) => void;
	accounts: Account[];
	account: string;
	onAccount: (id: string) => void;
	toAccount: string;
	onToAccount: (id: string) => void;
	onAddAccount?: () => void;
	methods: PaymentMethod[];
	method: PaymentMethod;
	onMethod: (method: PaymentMethod) => void;
}) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const [all, setAll] = useState(false);
	const tint = p.type === "expense" ? theme.error : p.type === "income" ? theme.success : theme.info;
	const water = mix(tint, "#0B1026", 0.42);
	const today = new Date();
	const day =
		p.when.toDateString() === today.toDateString()
			? "Today"
			: p.when.toDateString() === new Date(today.getTime() - 864e5).toDateString()
				? "Yesterday"
				: p.when.toLocaleDateString(undefined, { day: "numeric", month: "short", year: p.when.getFullYear() === today.getFullYear() ? undefined : "numeric" });
	const chosen = p.categories.findIndex((c) => c.key === p.category);
	const shown = all || p.categories.length <= FEW ? p.categories : chosen >= FEW - 1 ? [...p.categories.slice(0, FEW - 2), p.categories[chosen]] : p.categories.slice(0, FEW - 1);
	const cell = (width - 44) / 4;
	const card = p.accounts.find((a) => a.id === p.account)?.type === "credit_card";
	const others = p.accounts.filter((a) => a.id !== p.account);

	const head = (
		<View>
			<View style={{ backgroundColor: water, paddingLeft: 22, paddingRight: 10, paddingTop: 12, paddingBottom: 8 }}>
				<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
					<View style={{ flexDirection: "row", gap: 20 }} accessibilityRole="tablist">
						{TYPES.map((t) => {
							const on = t.key === p.type;
							return (
								<Pressable key={t.key} onPress={() => p.onType(t.key)} hitSlop={8} style={{ paddingVertical: 8 }} accessibilityRole="tab" accessibilityState={{ selected: on }}>
									<Text style={{ fontSize: 17, fontWeight: on ? "700" : "500", color: "#FFFFFF", opacity: on ? 1 : 0.8 }}>{t.label}</Text>
									<View style={{ height: 3, borderRadius: 2, marginTop: 4, backgroundColor: on ? "#FFFFFF" : "transparent" }} />
								</Pressable>
							);
						})}
					</View>
					<SheetClose color="#FFFFFF" onPress={p.onClose} />
				</View>
				<View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
					<Text style={[styles.amount, { opacity: 0.75, marginRight: 8 }]}>{p.currency}</Text>
					<TextInput
						value={p.amount}
						onChangeText={p.onAmount}
						placeholder="0"
						placeholderTextColor="#FFFFFF8C"
						keyboardType={Platform.OS === "ios" ? "decimal-pad" : "numeric"}
						selectionColor="#FFFFFF"
						autoFocus={!p.editing}
						accessibilityLabel="Amount"
						style={[styles.amount, { flex: 1, padding: 0 }]}
					/>
				</View>
			</View>
			<Svg width={width} height={WAVE} style={{ marginTop: -1 }}>
				<Path d={`M0 0H${width}V8C${width * 0.82} 26 ${width * 0.64} 2 ${width * 0.46} 12S${width * 0.14} 28 0 12Z`} fill={water} opacity={0.35} transform="translate(0 5)" />
				<Path d={`M0 0H${width}V6C${width * 0.84} 22 ${width * 0.66} 0 ${width * 0.48} 9S${width * 0.16} 22 0 8Z`} fill={water} />
			</Svg>
		</View>
	);

	return (
		<SheetPage
			visible={p.visible}
			onClose={p.onClose}
			head={head}
			foot={<SheetButton label={p.saving ? "Saving…" : p.editing ? "Save changes" : parseFloat(p.amount) > 0 ? `Add ${p.currency}${p.amount}` : "Add"} busy={p.saving} onPress={p.onSave} />}
		>
			<SheetLabel first>What was it for?</SheetLabel>
			<LineField value={p.description} onChangeText={p.onDescription} placeholder={p.type === "income" ? "Salary, a gift" : p.type === "transfer" ? "Topping up the wallet" : "Lunch, a bus ticket"} style={{ marginTop: -8 }} />

			{p.type !== "transfer" && (
				<View style={styles.grid}>
					{shown.map((c) => {
						const on = c.key === p.category;
						return (
							<View key={c.key} style={{ width: cell }}>
								<PressableScale onPress={() => p.onCategory(c.key)} pressedScale={0.93} style={styles.cell} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={c.name}>
									<View style={[styles.disc, { backgroundColor: on ? c.color : mix(theme.background, c.color, 0.16) }]}>
										<Ionicons name={c.icon as any} size={23} color={on ? labelOn(c.color) : c.color} />
									</View>
									<Text style={{ fontSize: 13, lineHeight: 17, fontWeight: on ? "700" : "500", color: on ? theme.text : theme.textSecondary, textAlign: "center" }} numberOfLines={2}>
										{c.name}
									</Text>
								</PressableScale>
							</View>
						);
					})}
					{shown.length < p.categories.length && (
						<View style={{ width: cell }}>
							<PressableScale onPress={() => setAll(true)} pressedScale={0.93} style={styles.cell} accessibilityRole="button">
								<View style={[styles.disc, { backgroundColor: theme.surfaceLight }]}>
									<Ionicons name="ellipsis-horizontal" size={23} color={theme.textSecondary} />
								</View>
								<Text style={{ fontSize: 13, lineHeight: 17, fontWeight: "500", color: theme.textSecondary }}>All {p.categories.length}</Text>
							</PressableScale>
						</View>
					)}
				</View>
			)}

			<SheetLabel>{p.type === "transfer" ? "Out of" : p.type === "income" ? "Into" : "From"}</SheetLabel>
			<View style={styles.wrap}>
				{p.accounts.map((a) => (
					<Pick key={a.id} label={a.name} dot={a.color} on={a.id === p.account} onPress={() => p.onAccount(a.id)} />
				))}
				{p.accounts.length === 0 &&
					(p.onAddAccount ? <Pick label="Add an account first" on={false} onPress={p.onAddAccount} /> : <Text style={{ fontSize: 15, color: theme.textSecondary }}>Add an account on the Money page first.</Text>)}
			</View>

			{p.type === "transfer" && (
				<>
					<SheetLabel>Into</SheetLabel>
					<View style={styles.wrap}>
						{others.map((a) => (
							<Pick key={a.id} label={a.name} dot={a.color} on={a.id === p.toAccount} onPress={() => p.onToAccount(a.id)} />
						))}
						{others.length === 0 && <Text style={{ fontSize: 15, color: theme.textSecondary }}>You need a second account to move money to.</Text>}
					</View>
				</>
			)}

			<SheetLabel>When</SheetLabel>
			<View style={styles.wrap}>
				<Pick label={day} on={false} onPress={() => p.onPickWhen("date")} />
				<Pick label={p.when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} on={false} onPress={() => p.onPickWhen("time")} />
			</View>
			{p.picker}

			{/* A credit card always pays by credit card. */}
			{!card && (
				<>
					<SheetLabel>{p.type === "income" ? "Received by" : "Paid with"}</SheetLabel>
					<View style={styles.wrap}>
						{p.methods.map((m) => (
							<Pick key={m} label={PAID[m] ?? m} on={m === p.method} onPress={() => p.onMethod(m)} />
						))}
					</View>
				</>
			)}
		</SheetPage>
	);
}

const styles = StyleSheet.create({
	amount: { fontFamily: BLOOM_DISPLAY, fontSize: 48, lineHeight: 58, letterSpacing: -1.4, color: "#FFFFFF", includeFontPadding: false },
	grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16, marginTop: 24 },
	cell: { alignItems: "center", gap: 7, paddingHorizontal: 3 },
	disc: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
	wrap: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
});
