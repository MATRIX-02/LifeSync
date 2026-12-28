// Money Hub (finance) - Main Screen

import { BackHandler } from "@/src/utils/back";
import {
	PremiumFeatureGate,
	useSubscriptionCheck,
} from "@/src/components/PremiumFeatureGate";
import { SharedDrawer } from "@/src/components/SharedDrawer";
import { DrawerScrim } from "@/src/components/DrawerScrim";
import { springDrawer } from "@/src/utils/motion";
import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { Theme, useColors, useTheme } from "@/src/context/themeContext";
import { useTabPersistence } from "@/src/hooks/useNavigationPersistence";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "@react-navigation/native"; // not expo-router's: that one re-renders on every page change
import { useRouter } from "expo-router";
import { useModuleRedirect } from "@/src/hooks/useModuleRedirect";
import { PageHeader, Sections } from "@/src/components/bloom/world/World";
import { useGoHome } from "@/src/context/bloomUiStore";
import React, { memo, useCallback, useEffect, useState } from "react";
import {
	Animated,
	Dimensions,
	Image,
	StatusBar,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from "react-native";

// Import Finance Components

import AccountManager from "@/src/components/finance/AccountManager";
import BudgetManager, { type BudgetTab } from "@/src/components/finance/BudgetManager";
import DetectedTransactions from "@/src/components/finance/DetectedTransactions";
import FinanceAIInsights from "@/src/components/finance/FinanceAIInsights";
import FinanceAnalytics from "@/src/components/finance/FinanceAnalytics";
import FinanceDashboard from "@/src/components/finance/FinanceDashboard";
import SplitWise from "@/src/components/finance/splitwise/SplitWise";
import TransactionList from "@/src/components/finance/TransactionList";
import { MyCharacterAvatar } from "@/src/components/bloom/CharacterArt";
import { useAuthStore } from "@/src/context/authStore";
import { useIsBloom } from "@/src/context/gameStore";

const { width, height } = Dimensions.get("window");

type FinanceTab =
	| "dashboard"
	| "transactions"
	| "budgets"
	| "split"
	| "analytics"
	| "insights";

// Kept as it is while the pages around it change (memo), or arriving here draws it all again.
export default memo(FinanceScreen);

function FinanceScreen() {
	const router = useRouter();
	const { isDark, toggleTheme } = useTheme();
	const theme = useColors();
	const { profile: authProfile, user } = useAuthStore();
	const bloom = useIsBloom();
	const {
		currency,
		accounts,
		updateAccount,
		deleteAccount,
		transactions,
		budgets,
		savingsGoals,
	} = useFinanceStore();
	const { isModuleEnabled, _hasHydrated } = useModuleStore();

	// Subscription checks for finance limits
	const subscriptionCheck = useSubscriptionCheck();

	// Check if module is disabled
	const isFinanceEnabled = isModuleEnabled("finance");

	const styles = createStyles(theme);

	// Persist active tab locally
	const [activeTab, setActiveTab, tabLoaded] = useTabPersistence<FinanceTab>(
		"finance",
		"dashboard",
		!bloom,
	);
	/** Bloom: the page open inside Plan. */
	const [planPart, setPlanPart] = useState<BudgetTab>("budgets");
	useEffect(() => setPlanPart("budgets"), [activeTab]);
	useGoHome("/finance", () => setActiveTab("dashboard"));
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [drawerAnim] = useState(new Animated.Value(-width * 0.8));
	const [showAccountManager, setShowAccountManager] = useState(false);

	const userName =
		authProfile?.full_name || user?.email?.split("@")[0] || "User";

	// A hook, so it has to run before the early returns below.
	useModuleRedirect("finance");

	// Animate drawer
	useEffect(() => {
		springDrawer(drawerAnim, drawerOpen, width * 0.8);
	}, [drawerOpen]);

	// Back from a page inside Money Hub goes up one level before leaving.
	useFocusEffect(
		useCallback(() => {
			if (!bloom || activeTab === "dashboard") return;
			const sub = BackHandler.addEventListener("hardwareBackPress", () => {
				if (activeTab === "budgets" && planPart !== "budgets") setPlanPart("budgets");
				else setActiveTab("dashboard");
				return true;
			});
			return () => sub.remove();
		}, [bloom, activeTab, planPart]),
	);

	// Show nothing while store is hydrating or tab state is loading
	if (!_hasHydrated || !tabLoaded) {
		return null;
	}

	if (!isFinanceEnabled) {
		return null;
	}

	const getGreeting = () => {
		const hour = new Date().getHours();
		if (hour < 12) return "Good Morning";
		if (hour < 17) return "Good Afternoon";
		return "Good Evening";
	};

	// Get current month transactions count for limit checking
	const getCurrentMonthTransactionCount = () => {
		const now = new Date();
		const currentMonth = now.getMonth();
		const currentYear = now.getFullYear();
		return transactions.filter((t: { date: string }) => {
			const txDate = new Date(t.date);
			return (
				txDate.getMonth() === currentMonth &&
				txDate.getFullYear() === currentYear
			);
		}).length;
	};

	const tabs: { id: FinanceTab; label: string; icon: string }[] = [
		{ id: "dashboard", label: "Home", icon: "home" },
		{ id: "transactions", label: "Transactions", icon: "swap-horizontal" },
		{ id: "budgets", label: "Budgets", icon: "pie-chart" },
		{ id: "split", label: "Split", icon: "people" },
		{ id: "analytics", label: "Analytics", icon: "stats-chart" },
		{ id: "insights", label: "Insights", icon: "sparkles" },
	];

	const openDrawer = () => setDrawerOpen(true);

	const detected = (
		<DetectedTransactions theme={theme} currency={currency} hasAccounts={accounts.length > 0} />
	);
	// Bloom keeps three sections in reach; the rest open from inside them.
	const main = activeTab === "transactions" || activeTab === "budgets" ? activeTab : "dashboard";
	const bloomNav = (color: string) => (
		<Sections
			items={[
				{ key: "dashboard", label: "Now" },
				{ key: "transactions", label: "Activity" },
				{ key: "budgets", label: "Plan" },
			]}
			active={main}
			onChange={(key) => setActiveTab(key as FinanceTab)}
			color={color}
			accent={theme.primary}
		/>
	);

	const renderContent = () => {
		if (showAccountManager) {
			return (
				<AccountManager
					accounts={accounts}
					currency={currency}
					theme={theme}
					onClose={() => setShowAccountManager(false)}
					onEdit={(account) => updateAccount(account.id, account)}
					onDelete={deleteAccount}
				/>
			);
		}
		switch (activeTab) {
			case "dashboard":
				return (
					<FinanceDashboard
						theme={theme}
						currency={currency}
						onOpenDrawer={openDrawer}
						subscriptionCheck={subscriptionCheck}
						nav={bloom ? bloomNav("#FFFFFF") : undefined}
						notice={bloom ? detected : undefined}
						onNavigate={setActiveTab}
					/>
				);
			case "transactions":
				return (
					<TransactionList
						theme={theme}
						currency={currency}
						onOpenDrawer={openDrawer}
						subscriptionCheck={subscriptionCheck}
						currentMonthTransactionCount={getCurrentMonthTransactionCount()}
					/>
				);
			case "budgets":
				return (
					<BudgetManager
						theme={theme}
						currency={currency}
						onOpenDrawer={openDrawer}
						subscriptionCheck={subscriptionCheck}
						currentBudgetCount={budgets.length}
						currentGoalCount={savingsGoals.length}
						part={planPart}
						onPart={setPlanPart}
					/>
				);
			case "split":
				return (
					<SplitWise
						theme={theme}
						currency={currency}
						onOpenDrawer={openDrawer}
					/>
				);
			case "analytics":
				return (
					<FinanceAnalytics
						theme={theme}
						currency={currency}
						onOpenDrawer={openDrawer}
						subscriptionCheck={subscriptionCheck}
					/>
				);
			case "insights":
				return (
					<PremiumFeatureGate feature="AI Insights" requiredPlan="pro">
						<FinanceAIInsights
							theme={theme}
							currency={currency}
							onOpenDrawer={openDrawer}
						/>
					</PremiumFeatureGate>
				);
			default:
				return (
					<FinanceDashboard
						theme={theme}
						currency={currency}
						onOpenDrawer={openDrawer}
					/>
				);
		}
	};

	if (bloom) {
		const inPlan = activeTab === "budgets" && planPart !== "budgets";
		const pushed = inPlan
			? { savings: "Savings goals", bills: "Bills", debts: "Owed and owing" }[planPart as "savings" | "bills" | "debts"]
			: { split: "Split", analytics: "Reports", insights: "Money coach" }[activeTab as string];
		return (
			<View style={styles.container}>
				{activeTab !== "dashboard" && (
					<PageHeader
						title={pushed ?? (activeTab === "budgets" ? "Plan" : "Activity")}
						onBack={inPlan ? () => setPlanPart("budgets") : pushed ? () => setActiveTab("dashboard") : undefined}
						nav={pushed ? undefined : bloomNav(theme.text)}
					/>
				)}
				<View style={{ flex: 1 }}>{renderContent()}</View>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<StatusBar
				barStyle={isDark ? "light-content" : "dark-content"}
				backgroundColor={theme.background}
			/>

			{/* Main Content */}

			{/* Drawer Overlay */}
			<DrawerScrim
				drawerAnim={drawerAnim}
				drawerWidth={width * 0.8}
				open={drawerOpen}
				onClose={() => setDrawerOpen(false)}
				style={styles.drawerOverlay}
			/>

			{/* Shared Drawer Component */}
			<SharedDrawer
				theme={theme}
				isDark={isDark}
				toggleTheme={toggleTheme}
				drawerAnim={drawerAnim}
				currentModule="finance"
				onCloseDrawer={() => setDrawerOpen(false)}
			/>
			<View style={styles.header}>
				<Text style={styles.headerTitle}>Money Hub</Text>
				<View style={styles.headerActions}>
					<TouchableOpacity
						onPress={() =>
							router.push({
								pathname: "/(tabs)/profile",
								params: { from: "finance" },
							})
						}
					>
						{bloom ? (
							<MyCharacterAvatar />
						) : authProfile?.avatar_url ? (
							<Image
								source={{ uri: authProfile.avatar_url }}
								style={styles.headerAvatar}
							/>
						) : (
							<Ionicons
								name="person-circle-outline"
								size={28}
								color={theme.text}
							/>
						)}
					</TouchableOpacity>
					<TouchableOpacity onPress={() => setDrawerOpen(true)}>
						<Ionicons name="ellipsis-vertical" size={22} color={theme.text} />
					</TouchableOpacity>
				</View>
			</View>

			{/* Auto-detected payments waiting for review */}
			<DetectedTransactions
				theme={theme}
				currency={currency}
				hasAccounts={accounts.length > 0}
			/>

			{/* Bottom Tab Bar */}
			<View style={styles.tabBar}>
				{tabs.map((tab) => (
					<TouchableOpacity
						key={tab.id}
						style={styles.tabItem}
						onPress={() => setActiveTab(tab.id)}
					>
						<View
							style={[
								styles.tabIconContainer,
								activeTab === tab.id && styles.tabIconContainerActive,
							]}
						>
							<Ionicons
								name={tab.icon as any}
								size={22}
								color={activeTab === tab.id ? theme.primary : theme.textMuted}
							/>
						</View>
						<Text
							style={[
								styles.tabLabel,
								activeTab === tab.id && styles.tabLabelActive,
							]}
						>
							{tab.label}
						</Text>
					</TouchableOpacity>
				))}
			</View>

			{/* Tab Content */}
			<View style={styles.content}>{renderContent()}</View>
		</View>
	);
}

const createStyles = (theme: Theme) =>
	StyleSheet.create({
		container: {
			flex: 1,
			backgroundColor: theme.background,
		},
		header: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			paddingHorizontal: 16,
			paddingVertical: 8,
		},
		headerTitle: {
			fontSize: 22,
			fontWeight: "700",
			color: theme.text,
		},
		headerActions: {
			flexDirection: "row",
			alignItems: "center",
			gap: 12,
		},
		headerAvatar: {
			width: 28,
			height: 28,
			borderRadius: 14,
		},
		content: {
			flex: 1,
		},
		tabBar: {
			flexDirection: "row",
			backgroundColor: theme.surface,
			paddingVertical: 8,
			paddingBottom: 12,
			borderTopWidth: 1,
			borderTopColor: theme.border,
		},
		tabItem: {
			flex: 1,
			alignItems: "center",
			gap: 4,
		},
		tabIconContainer: {
			width: 40,
			height: 40,
			borderRadius: 10,
			justifyContent: "center",
			alignItems: "center",
		},
		tabIconContainerActive: {
			backgroundColor: theme.primary + "20",
			borderRadius: 10,
		},
		tabLabel: {
			fontSize: 10,
			color: theme.textMuted,
		},
		tabLabelActive: {
			color: theme.primary,
			fontWeight: "600",
		},
		// Drawer styles
		drawerOverlay: {
			position: "absolute",
			top: 0,
			left: 0,
			right: 0,
			bottom: 0,
			backgroundColor: "rgba(0,0,0,0.5)",
			zIndex: 10,
		},
		drawer: {
			position: "absolute",
			top: 0,
			left: 0,
			bottom: 0,
			width: width * 0.8,
			backgroundColor: theme.background,
			zIndex: 20,
			paddingTop: 50,
			shadowColor: "#000",
			shadowOffset: { width: 2, height: 0 },
			shadowOpacity: 0.25,
			shadowRadius: 10,
			elevation: 10,
		},
		drawerHeader: {
			alignItems: "center",
			paddingVertical: 24,
			borderBottomWidth: 1,
			borderBottomColor: theme.border,
		},
		drawerAvatar: {
			width: 80,
			height: 80,
			borderRadius: 40,
			backgroundColor: theme.surface,
			justifyContent: "center",
			alignItems: "center",
			marginBottom: 12,
		},
		drawerAvatarImage: {
			width: 80,
			height: 80,
			borderRadius: 40,
			marginBottom: 12,
		},
		drawerName: {
			fontSize: 18,
			fontWeight: "600",
			color: theme.text,
			marginBottom: 4,
		},
		drawerEmail: {
			fontSize: 14,
			color: theme.textSecondary,
		},
		drawerContent: {
			flex: 1,
			paddingTop: 16,
			paddingHorizontal: 16,
		},
		drawerSectionTitle: {
			fontSize: 11,
			fontWeight: "700",
			color: theme.textMuted,
			letterSpacing: 1,
			marginBottom: 12,
			marginLeft: 4,
		},
		drawerItem: {
			flexDirection: "row",
			alignItems: "center",
			paddingHorizontal: 14,
			paddingVertical: 14,
			gap: 14,
			borderRadius: 16,
			marginBottom: 8,
			backgroundColor: theme.surfaceLight,
		},
		drawerItemIconNew: {
			width: 42,
			height: 42,
			borderRadius: 14,
			justifyContent: "center",
			alignItems: "center",
		},
		drawerItemIcon: {
			width: 40,
			height: 40,
			borderRadius: 12,
			justifyContent: "center",
			alignItems: "center",
		},
		drawerItemContent: {
			flex: 1,
		},
		drawerItemText: {
			fontSize: 16,
			fontWeight: "600",
			color: theme.text,
		},
		drawerItemSubtext: {
			fontSize: 12,
			color: theme.textMuted,
			marginTop: 2,
		},
		drawerItemBadge: {
			width: 28,
			height: 28,
			borderRadius: 14,
			backgroundColor: theme.warning + "20",
			justifyContent: "center",
			alignItems: "center",
		},
		drawerItemActive: {
			backgroundColor: theme.warning + "15",
			borderWidth: 1,
			borderColor: theme.warning + "30",
		},
		drawerItemTextActive: {
			color: theme.warning,
			fontWeight: "600",
		},
		drawerDivider: {
			height: 1,
			backgroundColor: theme.border,
			marginVertical: 16,
			marginHorizontal: 4,
		},
		drawerFooter: {
			padding: 20,
			borderTopWidth: 1,
			borderTopColor: theme.border,
		},
		themeToggle: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
		},
		themeToggleLabel: {
			flexDirection: "row",
			alignItems: "center",
			gap: 12,
		},
		themeToggleText: {
			fontSize: 14,
			color: theme.text,
		},
		toggle: {
			width: 50,
			height: 28,
			borderRadius: 14,
			backgroundColor: theme.surface,
			padding: 2,
			justifyContent: "center",
		},
		toggleOn: {
			backgroundColor: theme.primary,
		},
		toggleThumb: {
			width: 24,
			height: 24,
			borderRadius: 12,
			backgroundColor: theme.textMuted,
		},
		toggleThumbOn: {
			backgroundColor: "#fff",
			alignSelf: "flex-end",
		},
	});
