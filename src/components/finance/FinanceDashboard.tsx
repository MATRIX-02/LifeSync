// Finance Dashboard - Main overview with quick actions
import { SheetModal as Modal, useSheetStyles } from "@/src/components/bloom/sheet";
import { Alert } from "@/src/components/CustomAlert";
import AccountDigitsField from "@/src/components/finance/AccountDigitsField";
import {
	formatDigits,
	parseDigitsInput,
} from "@/src/services/transactionDetection/accountLinks";
import AddTransactionModal from "@/src/components/finance/AddTransactionModal";
import { LoadingState } from "@/src/components/LoadingState";
import { SubscriptionCheckResult } from "@/src/components/PremiumFeatureGate";
import { BloomMoney } from "@/src/components/bloom/money/BloomMoney";
import { useIsBloom } from "@/src/context/gameStore";
import { useFinancePrefsStore } from "@/src/context/financePrefsStore";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { Theme } from "@/src/context/themeContext";
import { useFinanceCategories } from "@/src/hooks/useFinanceCategories";
import { useModuleRefresh } from "@/src/hooks/useModuleRefresh";
import {
	Account,
	COLORS,
	TransactionType,
} from "@/src/types/finance";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import {
	Dimensions,
	Platform,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import { createStyles } from "./FinanceDashboard.styles";

const { width } = Dimensions.get("window");

interface FinanceDashboardProps {
	theme: Theme;
	currency: string;
	onOpenDrawer?: () => void;
	subscriptionCheck?: SubscriptionCheckResult;
	/** Bloom: the module's sections, a notice to lead with, and the way to the other pages. */
	nav?: React.ReactNode;
	notice?: React.ReactNode;
	onNavigate?: (tab: "transactions" | "budgets" | "split" | "analytics" | "insights") => void;
}

export default function FinanceDashboard({
	theme,
	currency,
	onOpenDrawer,
	subscriptionCheck,
	nav,
	notice,
	onNavigate,
}: FinanceDashboardProps) {
	const {
		accounts,
		transactions,
		savingsGoals,
		billReminders,
		debts,
		addAccount,
		deleteAccount,
		addTransaction,
		getFinancialSummary,
		getUpcomingBills,
		getNetWorth,
		updateAccount,
		loadError,
		isLoading,
		userId,
		initialize,
	} = useFinanceStore();

	const styles = useSheetStyles(createStyles(theme), theme, { chip: ["typeOption"], chipText: ["typeOptionText"] }, { typeOptionText: { textTransform: "none" } });
	const bloom = useIsBloom();
	// Written with its capital: Android measures the word before `capitalize` and cuts the end off.
	const typeName = (type: string) => {
		const name = type.replace("_", " ");
		return bloom ? name[0].toUpperCase() + name.slice(1) : name;
	};
	const categories = useFinanceCategories();
	const { refreshing, onRefresh } = useModuleRefresh("finance");

	// Transactions recorded this calendar month, for the plan limit. Matches
	// what finance.tsx passes to TransactionList, so the ceiling is the same
	// from either entry point.
	const currentMonthTransactionCount = useMemo(() => {
		const now = new Date();
		return transactions.filter((t) => {
			const d = new Date(t.date);
			return (
				d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
			);
		}).length;
	}, [transactions]);

	const [showAddAccount, setShowAddAccount] = useState(false);
	const [showAddTransaction, setShowAddTransaction] = useState(false);
	// Only decides which tab AddTransactionModal opens on; the modal owns the
	// rest of the form.
	const [transactionType, setTransactionType] =
		useState<TransactionType>("expense");
	const { hideBalance, toggleHideBalance } = useFinancePrefsStore();

	// Add Account Form State
	const [accountName, setAccountName] = useState("");
	const [accountType, setAccountType] = useState<Account["type"]>("bank");
	const [accountBalance, setAccountBalance] = useState("");
	const [accountColor, setAccountColor] = useState(COLORS[0]);
	const [accountDigits, setAccountDigits] = useState("");

	// Editing Account State
	const [editingAccount, setEditingAccount] = useState<Account | null>(null);
	const [editForm, setEditForm] = useState<{
		name: string;
		type: Account["type"];
		balance: string;
		color: string;
		digits: string;
	}>({
		name: "",
		type: "bank",
		balance: "",
		color: COLORS[0],
		digits: "",
	});

	// One set of digits belongs to one account: saving them here takes them
	// off any other account that listed them.
	const releaseDigitsFromOthers = (accountId: string | null, digits: string[]) => {
		if (digits.length === 0) return;
		for (const acc of accounts) {
			if (acc.id === accountId || !acc.linkedDigits?.length) continue;
			const kept = acc.linkedDigits.filter((d) => !digits.includes(d));
			if (kept.length !== acc.linkedDigits.length) {
				void updateAccount(acc.id, { linkedDigits: kept });
			}
		}
	};

	// Analytics
	const today = new Date().toISOString().split("T")[0];
	const startOfMonth = new Date(
		new Date().getFullYear(),
		new Date().getMonth(),
		1,
	)
		.toISOString()
		.split("T")[0];

	const monthSummary = useMemo(() => {
		return getFinancialSummary(startOfMonth, today);
	}, [transactions, startOfMonth, today]);

	const netWorth = useMemo(() => getNetWorth(), [accounts]);
	const upcomingBills = useMemo(() => getUpcomingBills(7), [billReminders]);

	const recentTransactions = useMemo(() => {
		return transactions.slice(0, 5);
	}, [transactions]);

	const handleAddAccount = () => {
		if (!accountName.trim()) {
			Alert.alert("Error", "Please enter account name");
			return;
		}

		const accountData: any = {
			name: accountName,
			type: accountType,
			currency: "INR",
			color: accountColor,
			icon:
				accountType === "cash"
					? "cash"
					: accountType === "credit_card"
						? "card"
						: "wallet",
			isDefault: accounts.length === 0,
		};
		const digits = parseDigitsInput(accountDigits);
		if (digits.length > 0) accountData.linkedDigits = digits;

		// For credit card, use creditLimit; for other types, use balance
		if (accountType === "credit_card") {
			accountData.creditLimit = parseFloat(accountBalance) || 0;
			accountData.creditUsed = 0;
			accountData.isSettled = false;
			accountData.balance = 0; // CC balance is the outstanding amount
		} else {
			accountData.balance = parseFloat(accountBalance) || 0;
		}

		releaseDigitsFromOthers(null, digits);
		addAccount(accountData);

		setAccountName("");
		setAccountBalance("");
		setAccountDigits("");
		setAccountType("bank");
		setShowAddAccount(false);
		Alert.alert("Success", "Account added successfully!");
	};

	const formatAmount = (value: number) => {
		return value.toLocaleString("en-IN", {
			minimumFractionDigits: 0,
			maximumFractionDigits: 2,
		});
	};

	const accountTypes: Account["type"][] = [
		"cash",
		"bank",
		"credit_card",
		"wallet",
		"investment",
	];

	const startEdit = (account: Account) => {
		setEditingAccount(account);
		setEditForm({
			name: account.name,
			type: account.type,
			balance:
				account.type === "credit_card"
					? String(account.creditLimit || 0)
					: String(account.balance),
			color: account.color,
			digits: formatDigits(account.linkedDigits),
		});
	};

	const handleSave = () => {
		if (!editForm.name.trim() || !editingAccount) return;
		const updated: Account = {
			...editingAccount,
			name: editForm.name,
			type: editForm.type as Account["type"],
			color: editForm.color,
			linkedDigits: parseDigitsInput(editForm.digits),
		};
		if (editForm.type === "credit_card") {
			updated.creditLimit = parseFloat(editForm.balance) || 0;
		} else {
			updated.balance = parseFloat(editForm.balance) || 0;
		}
		releaseDigitsFromOthers(updated.id, updated.linkedDigits ?? []);
		updateAccount(updated.id, updated);
		setEditingAccount(null);
	};

	// First load only: a refresh keeps the existing content on screen.
	if (isLoading && accounts.length === 0 && transactions.length === 0) {
		return <LoadingState label="Loading your finances…" />;
	}

	// Every sheet the dashboard can open. Both designs use the same ones.
	const sheets = (
		<>
			{/* Add Account Modal */}
			<Modal visible={showAddAccount} animationType="slide" transparent onRequestClose={() => setShowAddAccount(false)}>
				<View style={styles.modalOverlay}>
					<View style={styles.modalContent}>
						<View style={styles.modalHeader}>
							<Text style={styles.modalTitle}>Add Account</Text>
							<TouchableOpacity onPress={() => setShowAddAccount(false)}>
								<Ionicons name="close" size={24} color={theme.text} />
							</TouchableOpacity>
						</View>

						<ScrollView showsVerticalScrollIndicator={false}>
							<View style={styles.formGroup}>
								<Text style={styles.formLabel}>Account Name</Text>
								<TextInput
									style={styles.formInput}
									value={accountName}
									onChangeText={setAccountName}
									placeholder="e.g., HDFC Savings"
									placeholderTextColor={theme.textMuted}
								/>
							</View>

							<View style={styles.formGroup}>
								<Text style={styles.formLabel}>Account Type</Text>
								<View style={styles.typeSelector}>
									{accountTypes.map((type) => (
										<TouchableOpacity
											key={type}
											style={[
												styles.typeOption,
												accountType === type && styles.typeOptionActive,
											]}
											onPress={() => setAccountType(type)}
										>
											<Ionicons
												name={
													type === "cash"
														? "cash"
														: type === "credit_card"
															? "card"
															: type === "investment"
																? "trending-up"
																: "wallet"
												}
												size={20}
												color={accountType === type ? "#FFF" : theme.text}
											/>
											<Text
												style={[
													styles.typeOptionText,
													accountType === type && styles.typeOptionTextActive,
												]}
											>
												{typeName(type)}
											</Text>
										</TouchableOpacity>
									))}
								</View>
							</View>

							<View style={styles.formGroup}>
								<Text style={styles.formLabel}>
									{accountType === "credit_card"
										? "Max Limit"
										: "Current Balance"}
								</Text>
								<TextInput
									style={styles.formInput}
									value={accountBalance}
									onChangeText={setAccountBalance}
									placeholder="0.00"
									placeholderTextColor={theme.textMuted}
									keyboardType={
										Platform.OS === "ios" ? "decimal-pad" : "numeric"
									}
								/>
								<View style={styles.colorSelector}>
									{COLORS.map((color) => (
										<TouchableOpacity
											key={color}
											style={[
												styles.colorOption,
												{ backgroundColor: color },
												accountColor === color && styles.colorOptionActive,
											]}
											onPress={() => setAccountColor(color)}
										>
											{accountColor === color && (
												<Ionicons name="checkmark" size={16} color="#FFF" />
											)}
										</TouchableOpacity>
									))}
								</View>
							</View>

							<AccountDigitsField
								value={accountDigits}
								onChange={setAccountDigits}
								theme={theme}
								accountType={accountType}
								groupStyle={styles.formGroup}
								labelStyle={styles.formLabel}
								inputStyle={styles.formInput}
							/>

							<TouchableOpacity
								style={styles.submitButton}
								onPress={handleAddAccount}
							>
								<Text style={styles.submitButtonText}>Add Account</Text>
							</TouchableOpacity>
						</ScrollView>
					</View>
				</View>
			</Modal>

			{/* Add Transaction Modal */}
			<AddTransactionModal
				visible={showAddTransaction}
				onClose={() => setShowAddTransaction(false)}
				theme={theme}
				currency={currency}
				initialType={transactionType}
				onAddAccount={() => setShowAddAccount(true)}
				subscriptionCheck={subscriptionCheck}
				currentMonthTransactionCount={currentMonthTransactionCount}
			/>

			{/* Edit Account Modal */}
			{editingAccount && (
				<Modal visible animationType="slide" transparent onRequestClose={() => setEditingAccount(null)}>
					<View style={styles.modalOverlay}>
						<View style={styles.modalContent}>
							<View style={styles.modalHeader}>
								<Text style={styles.modalTitle}>Edit Account</Text>
								<TouchableOpacity onPress={() => setEditingAccount(null)}>
									<Ionicons name="close" size={24} color={theme.text} />
								</TouchableOpacity>
							</View>
							<ScrollView showsVerticalScrollIndicator={false}>
								<View style={styles.formGroup}>
									<Text style={styles.formLabel}>Account Name</Text>
									<TextInput
										style={styles.formInput}
										value={editForm.name}
										onChangeText={(v) => setEditForm({ ...editForm, name: v })}
										placeholder="e.g., HDFC Savings"
										placeholderTextColor={theme.textMuted}
									/>
								</View>
								<View style={styles.formGroup}>
									<Text style={styles.formLabel}>Account Type</Text>
									<View style={styles.typeSelector}>
										{[
											"cash",
											"bank",
											"credit_card",
											"wallet",
											"investment",
										].map((type) => (
											<TouchableOpacity
												key={type}
												style={[
													styles.typeOption,
													editForm.type === type && styles.typeOptionActive,
												]}
												onPress={() =>
													setEditForm({
														...editForm,
														type: type as Account["type"],
													})
												}
											>
												<Ionicons
													name={
														type === "cash"
															? "cash"
															: type === "credit_card"
																? "card"
																: type === "investment"
																	? "trending-up"
																	: "wallet"
													}
													size={20}
													color={editForm.type === type ? "#FFF" : theme.text}
												/>
												<Text
													style={[
														styles.typeOptionText,
														editForm.type === type &&
															styles.typeOptionTextActive,
													]}
												>
													{typeName(type)}
												</Text>
											</TouchableOpacity>
										))}
									</View>
								</View>
								<View style={styles.formGroup}>
									<Text style={styles.formLabel}>
										{editForm.type === "credit_card"
											? "Max Limit"
											: "Current Balance"}
									</Text>
									<TextInput
										style={styles.formInput}
										value={editForm.balance}
										onChangeText={(v) =>
											setEditForm({ ...editForm, balance: v })
										}
										placeholder="0.00"
										placeholderTextColor={theme.textMuted}
										keyboardType={
											Platform.OS === "ios" ? "decimal-pad" : "numeric"
										}
									/>
									<View style={styles.colorSelector}>
										{COLORS.map((color) => (
											<TouchableOpacity
												key={color}
												style={[
													styles.colorOption,
													{ backgroundColor: color },
													editForm.color === color && styles.colorOptionActive,
												]}
												onPress={() => setEditForm({ ...editForm, color })}
											>
												{editForm.color === color && (
													<Ionicons name="checkmark" size={16} color="#FFF" />
												)}
											</TouchableOpacity>
										))}
									</View>
								</View>
								<AccountDigitsField
									value={editForm.digits}
									onChange={(digits) => setEditForm({ ...editForm, digits })}
									theme={theme}
									accountType={editForm.type}
									groupStyle={styles.formGroup}
									labelStyle={styles.formLabel}
									inputStyle={styles.formInput}
								/>
								<TouchableOpacity
									style={styles.submitButton}
									onPress={handleSave}
								>
									<Text style={styles.submitButtonText}>Save</Text>
								</TouchableOpacity>
								<TouchableOpacity
									style={[
										styles.submitButton,
										{ backgroundColor: bloom ? "transparent" : theme.surface },
									]}
									onPress={() => setEditingAccount(null)}
								>
									<Text
										style={[
											styles.submitButtonText,
											{ color: theme.textMuted },
										]}
									>
										Cancel
									</Text>
								</TouchableOpacity>
							</ScrollView>
						</View>
					</View>
				</Modal>
			)}
		</>
	);

	if (bloom) {
		return (
			<>
				<BloomMoney
					nav={nav}
					notice={
						<>
							{notice}
							{loadError && (
								<TouchableOpacity
									style={styles.loadErrorBanner}
									disabled={isLoading}
									onPress={() => userId && initialize(userId)}
								>
									<Ionicons name="cloud-offline-outline" size={18} color={theme.error} />
									<Text style={styles.loadErrorText}>
										Couldn't load your finance data. Tap to try again.
									</Text>
								</TouchableOpacity>
							)}
						</>
					}
					currency={currency}
					hidden={hideBalance}
					onToggleHidden={toggleHideBalance}
					onActivity={() => onNavigate?.("transactions")}
					onBudgets={() => onNavigate?.("budgets")}
					onSplit={() => onNavigate?.("split")}
					onReports={() => onNavigate?.("analytics")}
					onCoach={() => onNavigate?.("insights")}
					onAddAccount={() => setShowAddAccount(true)}
					onEditAccount={startEdit}
					onDeleteAccount={(account) =>
						Alert.alert(
							"Delete account",
							`Are you sure you want to delete "${account.name}"? This action cannot be undone.`,
							[
								{ text: "Cancel", style: "cancel" },
								{ text: "Delete", style: "destructive", onPress: () => deleteAccount(account.id) },
							],
						)
					}
					refreshing={refreshing}
					onRefresh={onRefresh}
				/>
				{sheets}
			</>
		);
	}

	return (
		<ScrollView
			style={styles.container}
			showsVerticalScrollIndicator={false}
			refreshControl={
				<RefreshControl
					refreshing={refreshing}
					onRefresh={onRefresh}
					tintColor={theme.primary}
					colors={[theme.primary]}
				/>
			}
		>
			{/* Load failure banner - the data on screen may be stale or empty */}
			{loadError && (
				<View style={styles.loadErrorBanner}>
					<Ionicons
						name="cloud-offline-outline"
						size={18}
						color={theme.error}
					/>
					<Text style={styles.loadErrorText} numberOfLines={2}>
						Couldn't load your finance data. Showing what's on this device.
					</Text>
					<TouchableOpacity
						style={styles.loadErrorRetry}
						disabled={isLoading}
						onPress={() => userId && initialize(userId)}
					>
						<Text style={styles.loadErrorRetryText}>
							{isLoading ? "..." : "Retry"}
						</Text>
					</TouchableOpacity>
				</View>
			)}

			{/* Header */}
			<View style={styles.header}>
				<View>
					<Text style={styles.headerGreeting}>
						{new Date().toLocaleDateString("en-US", {
							weekday: "long",
							day: "numeric",
							month: "short",
						})}
					</Text>
					<Text style={styles.headerTitle}>My Finances</Text>
				</View>
				<View style={styles.headerActions}>
					<TouchableOpacity
						style={styles.headerButton}
						onPress={() => setShowAddTransaction(true)}
					>
						<Ionicons name="add" size={22} color={theme.text} />
					</TouchableOpacity>
				</View>
			</View>

			{/* Balance Card */}
			<View style={styles.balanceCard}>
				<View style={styles.balanceHeader}>
					<View style={styles.balanceHeaderLeft}>
						<Ionicons
							name="wallet-outline"
							size={18}
							color="rgba(255,255,255,0.8)"
						/>
						<Text style={styles.balanceLabel}>Total Balance</Text>
					</View>
					<TouchableOpacity
						style={styles.eyeButton}
						onPress={toggleHideBalance}
					>
						<Ionicons
							name={hideBalance ? "eye-off-outline" : "eye-outline"}
							size={20}
							color="rgba(255,255,255,0.8)"
						/>
					</TouchableOpacity>
				</View>
				<Text style={styles.balanceAmount}>
					{hideBalance ? "••••••" : `${currency}${formatAmount(netWorth)}`}
				</Text>
				<View style={styles.balanceStats}>
					<View style={styles.balanceStat}>
						<View style={styles.balanceStatIcon}>
							<Ionicons name="trending-up" size={14} color="#4ADE80" />
						</View>
						<View>
							<Text style={styles.balanceStatValue}>
								{hideBalance
									? "••••"
									: `${currency}${formatAmount(monthSummary.totalIncome)}`}
							</Text>
							<Text style={styles.balanceStatLabel}>Income</Text>
						</View>
					</View>
					<View style={styles.balanceStatDivider} />
					<View style={styles.balanceStat}>
						<View
							style={[
								styles.balanceStatIcon,
								{ backgroundColor: "rgba(248,113,113,0.2)" },
							]}
						>
							<Ionicons name="trending-down" size={14} color="#F87171" />
						</View>
						<View>
							<Text style={styles.balanceStatValue}>
								{hideBalance
									? "••••"
									: `${currency}${formatAmount(monthSummary.totalExpenses)}`}
							</Text>
							<Text style={styles.balanceStatLabel}>Expenses</Text>
						</View>
					</View>
				</View>
			</View>

			{/* Quick Actions */}
			<View style={styles.quickActionsCard}>
				<TouchableOpacity
					style={styles.quickAction}
					onPress={() => {
						setTransactionType("expense");
						setShowAddTransaction(true);
					}}
				>
					<View
						style={[
							styles.quickActionIcon,
							{ backgroundColor: theme.error + "15" },
						]}
					>
						<Ionicons name="arrow-up-outline" size={20} color={theme.error} />
					</View>
					<Text style={styles.quickActionText}>Expense</Text>
				</TouchableOpacity>

				<TouchableOpacity
					style={styles.quickAction}
					onPress={() => {
						setTransactionType("income");
						setShowAddTransaction(true);
					}}
				>
					<View
						style={[
							styles.quickActionIcon,
							{ backgroundColor: theme.success + "15" },
						]}
					>
						<Ionicons
							name="arrow-down-outline"
							size={20}
							color={theme.success}
						/>
					</View>
					<Text style={styles.quickActionText}>Income</Text>
				</TouchableOpacity>

				<TouchableOpacity
					style={styles.quickAction}
					onPress={() => {
						setTransactionType("transfer");
						setShowAddTransaction(true);
					}}
				>
					<View
						style={[
							styles.quickActionIcon,
							{ backgroundColor: theme.primary + "15" },
						]}
					>
						<Ionicons
							name="swap-horizontal-outline"
							size={20}
							color={theme.primary}
						/>
					</View>
					<Text style={styles.quickActionText}>Transfer</Text>
				</TouchableOpacity>

				<TouchableOpacity
					style={styles.quickAction}
					onPress={() => setShowAddAccount(true)}
				>
					<View
						style={[
							styles.quickActionIcon,
							{ backgroundColor: theme.accent + "15" },
						]}
					>
						<Ionicons name="card-outline" size={20} color={theme.accent} />
					</View>
					<Text style={styles.quickActionText}>Account</Text>
				</TouchableOpacity>
			</View>

			{/* Accounts */}
			<View style={styles.section}>
				<View style={styles.sectionHeader}>
					<Text style={styles.sectionTitle}>My Accounts</Text>
					<TouchableOpacity
						style={styles.sectionAction}
						onPress={() => setShowAddAccount(true)}
					>
						<Ionicons name="add" size={18} color={theme.primary} />
					</TouchableOpacity>
				</View>

				{accounts.length === 0 ? (
					<TouchableOpacity
						style={styles.emptyCard}
						onPress={() => setShowAddAccount(true)}
					>
						<View style={styles.emptyIconWrapper}>
							<Ionicons name="wallet-outline" size={28} color={theme.primary} />
						</View>
						<Text style={styles.emptyTitle}>No accounts yet</Text>
						<Text style={styles.emptySubtitle}>
							Tap to add your first account
						</Text>
					</TouchableOpacity>
				) : (
					<ScrollView horizontal showsHorizontalScrollIndicator={false}>
						{accounts.map((account) => (
							<View key={account.id} style={styles.accountCard}>
								<View style={styles.accountCardHeader}>
									<View
										style={[
											styles.accountIconWrapper,
											{ backgroundColor: account.color + "18" },
										]}
									>
										<Ionicons
											name={
												account.type === "cash"
													? "cash-outline"
													: account.type === "credit_card"
														? "card-outline"
														: account.type === "investment"
															? "trending-up-outline"
															: account.type === "bank"
																? "business-outline"
																: "wallet-outline"
											}
											size={21}
											color={account.color}
										/>
									</View>
									<View style={styles.accountActions}>
										<TouchableOpacity
											style={styles.accountActionButton}
											accessibilityRole="button"
											accessibilityLabel={`Edit ${account.name}`}
											onPress={() => startEdit(account)}
										>
											<Ionicons name="pencil" size={15} color={theme.primary} />
										</TouchableOpacity>
										<TouchableOpacity
											style={styles.accountActionButton}
											accessibilityRole="button"
											accessibilityLabel={`Delete ${account.name}`}
											onPress={() =>
												Alert.alert(
													"Delete account",
													`Are you sure you want to delete "${account.name}"? This action cannot be undone.`,
													[
														{ text: "Cancel", style: "cancel" },
														{
															text: "Delete",
															style: "destructive",
															onPress: () => deleteAccount(account.id),
														},
													],
													{ cancelable: true },
												)
											}
										>
											<Ionicons
												name="trash-outline"
												size={15}
												color={theme.error}
											/>
										</TouchableOpacity>
									</View>
								</View>
								<Text style={styles.accountName} numberOfLines={1}>
									{account.name}
								</Text>
								<Text style={styles.accountType} numberOfLines={1}>
									{account.type.replace("_", " ")}
									{account.linkedDigits?.length ? (
										// Same line as the type so the fixed-height card doesn't grow.
										<Text style={styles.accountDigits}>
											{`  ••${account.linkedDigits[0]}`}
											{account.linkedDigits.length > 1
												? ` +${account.linkedDigits.length - 1}`
												: ""}
										</Text>
									) : null}
								</Text>
								<View style={styles.accountBalanceBlock}>
									<Text style={styles.accountBalanceLabel}>
										{account.type === "credit_card"
											? "Available credit"
											: "Current balance"}
									</Text>
									<Text
										style={styles.accountBalance}
										numberOfLines={1}
										adjustsFontSizeToFit
										minimumFontScale={0.8}
									>
										{hideBalance
											? "••••"
											: account.type === "credit_card"
												? `${currency}${formatAmount(
														(account.creditLimit || 0) -
															(account.creditUsed || 0),
													)}`
												: `${currency}${formatAmount(account.balance)}`}
									</Text>
									{account.type === "credit_card" && (
										<Text style={styles.accountLimit} numberOfLines={1}>
											{hideBalance
												? "of •••• limit"
												: `of ${currency}${formatAmount(
														account.creditLimit || 0,
													)} limit`}
										</Text>
									)}
								</View>
							</View>
						))}
						<TouchableOpacity
							style={styles.addAccountCard}
							onPress={() => setShowAddAccount(true)}
						>
							<View style={styles.addAccountIcon}>
								<Ionicons name="add" size={24} color={theme.primary} />
							</View>
							<Text style={styles.addAccountText}>Add</Text>
						</TouchableOpacity>
					</ScrollView>
				)}
			</View>

			{/* Spending Insights */}
			{monthSummary.topCategories.length > 0 && (
				<View style={styles.section}>
					<View style={styles.sectionHeader}>
						<Text style={styles.sectionTitle}>Top Spending</Text>
						<Text style={styles.sectionBadge}>This Month</Text>
					</View>

					<View style={styles.spendingCard}>
						{monthSummary.topCategories.slice(0, 3).map((cat, index) => {
							const catInfo = categories.getInfo("expense", cat.category);
							return (
								<View key={cat.category} style={styles.spendingItem}>
									<View
										style={[
											styles.spendingIcon,
											{ backgroundColor: catInfo.color + "15" },
										]}
									>
										<Ionicons
											name={catInfo.icon as any}
											size={18}
											color={catInfo.color}
										/>
									</View>
									<View style={styles.spendingInfo}>
										<View style={styles.spendingHeader}>
											<Text style={styles.spendingCategory}>
												{catInfo.name}
											</Text>
											<Text style={styles.spendingAmount}>
												{hideBalance
													? "••••"
													: `${currency}${formatAmount(cat.amount)}`}
											</Text>
										</View>
										<View style={styles.spendingBarBg}>
											<View
												style={[
													styles.spendingBar,
													{
														width: `${cat.percentage}%`,
														backgroundColor: catInfo.color,
													},
												]}
											/>
										</View>
									</View>
								</View>
							);
						})}
					</View>
				</View>
			)}

			{/* Upcoming Bills */}
			{upcomingBills.length > 0 && (
				<View style={styles.section}>
					<View style={styles.sectionHeader}>
						<Text style={styles.sectionTitle}>Upcoming Bills</Text>
						<Text style={styles.sectionBadge}>Next 7 Days</Text>
					</View>

					<View style={styles.billsCard}>
						{upcomingBills.map((bill) => {
							const catInfo = categories.getInfo("expense", bill.category);
							const daysLeft = Math.ceil(
								(new Date(bill.dueDate).getTime() - new Date().getTime()) /
									(1000 * 60 * 60 * 24),
							);
							return (
								<View key={bill.id} style={styles.billItem}>
									<View
										style={[
											styles.billIcon,
											{ backgroundColor: catInfo.color + "15" },
										]}
									>
										<Ionicons
											name={catInfo.icon as any}
											size={18}
											color={catInfo.color}
										/>
									</View>
									<View style={styles.billInfo}>
										<Text style={styles.billName}>{bill.name}</Text>
										<View style={styles.billDueWrapper}>
											<Ionicons
												name="time-outline"
												size={12}
												color={theme.warning}
											/>
											<Text style={styles.billDue}>
												{daysLeft === 0 ? "Due Today" : `${daysLeft} days left`}
											</Text>
										</View>
									</View>
									<Text style={styles.billAmount}>
										{hideBalance
											? "••••"
											: `${currency}${formatAmount(bill.amount)}`}
									</Text>
								</View>
							);
						})}
					</View>
				</View>
			)}

			{/* Recent Transactions */}
			<View style={styles.section}>
				<View style={styles.sectionHeader}>
					<Text style={styles.sectionTitle}>Recent Transactions</Text>
					<TouchableOpacity>
						<Text style={styles.seeAll}>See All</Text>
					</TouchableOpacity>
				</View>

				{recentTransactions.length === 0 ? (
					<View style={styles.emptyCard}>
						<View style={styles.emptyIconWrapper}>
							<Ionicons
								name="receipt-outline"
								size={28}
								color={theme.primary}
							/>
						</View>
						<Text style={styles.emptyTitle}>No transactions yet</Text>
						<Text style={styles.emptySubtitle}>
							Your transactions will appear here
						</Text>
					</View>
				) : (
					<View style={styles.transactionsCard}>
						{recentTransactions.map((transaction, index) => {
							const catInfo = categories.getInfo(
								transaction.type,
								transaction.category,
							);
							const isLast = index === recentTransactions.length - 1;
							return (
								<View
									key={transaction.id}
									style={[
										styles.transactionItem,
										!isLast && styles.transactionItemBorder,
									]}
								>
									<View
										style={[
											styles.transactionIcon,
											{
												backgroundColor:
													(catInfo?.color || theme.primary) + "15",
											},
										]}
									>
										<Ionicons
											name={(catInfo?.icon as any) || "ellipsis-horizontal"}
											size={18}
											color={catInfo?.color || theme.text}
										/>
									</View>
									<View style={styles.transactionInfo}>
										<Text
											style={styles.transactionDescription}
											numberOfLines={1}
										>
											{transaction.description}
										</Text>
										<Text style={styles.transactionCategory}>
											{catInfo?.name || transaction.category}
										</Text>
									</View>
									<Text
										style={[
											styles.transactionAmount,
											{
												color:
													transaction.type === "income"
														? theme.success
														: transaction.type === "expense"
															? theme.error
															: theme.primary,
											},
										]}
									>
										{transaction.type === "income" ? "+" : "-"}
										{hideBalance
											? "••••"
											: `${currency}${formatAmount(transaction.amount)}`}
									</Text>
								</View>
							);
						})}
					</View>
				)}
			</View>

			{/* Savings Goals Preview */}
			{savingsGoals.length > 0 && (
				<View style={styles.section}>
					<View style={styles.sectionHeader}>
						<Text style={styles.sectionTitle}>Savings Goals</Text>
						<TouchableOpacity>
							<Text style={styles.seeAll}>See All</Text>
						</TouchableOpacity>
					</View>

					<ScrollView horizontal showsHorizontalScrollIndicator={false}>
						{savingsGoals.slice(0, 3).map((goal) => {
							const progress = (goal.currentAmount / goal.targetAmount) * 100;
							return (
								<View key={goal.id} style={styles.goalCard}>
									<View
										style={[
											styles.goalIconWrapper,
											{ backgroundColor: goal.color + "20" },
										]}
									>
										<Ionicons
											name={goal.icon as any}
											size={20}
											color={goal.color}
										/>
									</View>
									<Text style={styles.goalName} numberOfLines={1}>
										{goal.name}
									</Text>
									<View style={styles.goalProgressBg}>
										<View
											style={[
												styles.goalProgressBar,
												{
													width: `${Math.min(100, progress)}%`,
													backgroundColor: goal.color,
												},
											]}
										/>
									</View>
									<View style={styles.goalAmounts}>
										<Text style={styles.goalCurrent}>
											{hideBalance
												? "••••"
												: `${currency}${formatAmount(goal.currentAmount)}`}
										</Text>
										<Text style={styles.goalTarget}>
											/ {currency}
											{formatAmount(goal.targetAmount)}
										</Text>
									</View>
								</View>
							);
						})}
					</ScrollView>
				</View>
			)}

			<View style={{ height: 30 }} />

			{sheets}
		</ScrollView>
	);
}
