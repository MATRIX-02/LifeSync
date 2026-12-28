// FitZone (workouts) Main Screen - Tab-based navigation

import { BackHandler } from "@/src/utils/back";
import type { SubTab } from "@/src/components/workout/nutriplan/types";
import {
	PremiumFeatureGate,
	useSubscriptionCheck,
} from "@/src/components/PremiumFeatureGate";
import { SharedDrawer } from "@/src/components/SharedDrawer";
import { DrawerScrim } from "@/src/components/DrawerScrim";
import { springDrawer, springs } from "@/src/utils/motion";
import {
	ActiveWorkoutScreen,
	NutriPlan,
	WorkoutDashboard,
	WorkoutHistory,
	WorkoutPlans,
	WorkoutStatistics,
} from "@/src/components/workout";
import WorkoutAIInsights from "@/src/components/workout/WorkoutAIInsights";
import { MyCharacterAvatar } from "@/src/components/bloom/CharacterArt";
import { useAuthStore } from "@/src/context/authStore";
import { useIsBloom } from "@/src/context/gameStore";
import { useModuleStore } from "@/src/context/moduleContext";
import { Theme, useColors, useTheme } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { useTabPersistence } from "@/src/hooks/useNavigationPersistence";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "@react-navigation/native"; // not expo-router's: that one re-renders on every page change
import { useLocalSearchParams, useRouter } from "expo-router";
import { useModuleRedirect } from "@/src/hooks/useModuleRedirect";
import { HeaderLink, PageHeader, Sections } from "@/src/components/bloom/world/World";
import { useBloomUi, useGoHome } from "@/src/context/bloomUiStore";
import React, { memo, useCallback, useEffect, useState, useRef } from "react";
import {
	Animated,
	Dimensions,
	useWindowDimensions,
	Image,
	Modal,
	StatusBar,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

type TabType =
	| "dashboard"
	| "nutrition"
	| "statistics"
	| "plans"
	| "history"
	| "insights";

const tabs: { key: TabType; label: string; icon: string }[] = [
	{ key: "dashboard", label: "Dashboard", icon: "home" },
	{ key: "nutrition", label: "Nutrition", icon: "nutrition" },
	{ key: "statistics", label: "Stats", icon: "stats-chart" },
	{ key: "plans", label: "Plans", icon: "clipboard" },
	{ key: "history", label: "History", icon: "time" },
	{ key: "insights", label: "Insights", icon: "sparkles" },
];

/** Bloom: the pages behind the Food table. */
const FOOD_PAGES: Partial<Record<SubTab, string>> = { water: "Water", gut: "Gut health", fasting: "Fasting", insights: "Food insights" };

// Kept as it is while the pages around it change (memo), or arriving here draws it all again.
export default memo(WorkoutTrackerScreen);

/** Reads `?open=` from a link. Apart from the screen, because it re-renders on every page change. */
function LinkedPart({ onOpen }: { onOpen: (part: string) => void }) {
	const router = useRouter();
	const { open } = useLocalSearchParams<{ open?: string }>();
	useEffect(() => {
		if (!open) return;
		onOpen(open);
		router.setParams({ open: undefined });
	}, [open, onOpen, router]);
	return null;
}

function WorkoutTrackerScreen() {
	// Live width - the module-level one is frozen at load and goes stale on rotation.
	const { width } = useWindowDimensions();
	const router = useRouter();
	const { isDark, toggleTheme } = useTheme();
	const theme = useColors();
	const { fitnessProfile, currentSession, workoutPlans, workoutSessions } =
		useWorkoutStore();
	const { profile: authProfile, user } = useAuthStore();
	const bloom = useIsBloom();
	const { isModuleEnabled, _hasHydrated } = useModuleStore();

	// Subscription checks for workout limits
	const subscriptionCheck = useSubscriptionCheck();

	// Check if module is disabled
	const isWorkoutEnabled = isModuleEnabled("workout");

	// Persist active tab locally
	const [activeTab, setActiveTab, tabLoaded] = useTabPersistence<TabType>(
		"workout",
		"dashboard",
		!bloom,
	);
	/** Bloom: the page open inside Food. */
	const [foodPart, setFoodPart] = useState<SubTab>("hydration");
	const workoutBack = useRef<(() => void) | null>(null);
	useEffect(() => setFoodPart("hydration"), [activeTab]);
	useGoHome("/workout", () => setActiveTab("dashboard"));
	// The water widget opens the Food page.
	const openLinked = useCallback((open: string) => {
		setActiveTab(open === "food" ? "nutrition" : "dashboard");
		setFoodPart("hydration");
	}, [setActiveTab]);
	const [tabIndicatorAnim] = useState(new Animated.Value(0));
	const [showActiveWorkout, setShowActiveWorkout] = useState(false);
	/** A new key reopens the workout: Android closes a modal on a hardware Escape key without telling us. */
	const [workoutKey, setWorkoutKey] = useState(0);
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [drawerAnim] = useState(new Animated.Value(-width * 0.8));

	const userName =
		authProfile?.full_name || user?.email?.split("@")[0] || "User";
	const styles = createStyles(theme);

	// Get current month workout count for limit checking
	const getCurrentMonthWorkoutCount = () => {
		const now = new Date();
		const currentMonth = now.getMonth();
		const currentYear = now.getFullYear();
		return workoutSessions.filter((s) => {
			const sessionDate = new Date(s.date);
			return (
				sessionDate.getMonth() === currentMonth &&
				sessionDate.getFullYear() === currentYear
			);
		}).length;
	};

	// A hook, so it has to run before the early returns below.
	useModuleRedirect("workout");

	// Animate drawer
	useEffect(() => {
		springDrawer(drawerAnim, drawerOpen, width * 0.8);
	}, [drawerOpen]);

	// Initialize tab indicator position only once when tab is loaded
	useEffect(() => {
		if (tabLoaded && activeTab) {
			const tabIndex = tabs.findIndex((t) => t.key === activeTab);
			if (tabIndex >= 0) {
				tabIndicatorAnim.setValue(tabIndex);
			}
		}
	}, [tabLoaded]); // Only run once when tabLoaded changes

	// Picked from the lotus button. NutriPlan opens the meal form and clears that one itself.
	const intent = useBloomUi((s) => s.intent);
	useEffect(() => {
		if (!bloom || !tabLoaded || !intent || intent === "habit") return;
		if (intent !== "meal") useBloomUi.getState().setIntent(null);
		setActiveTab(intent === "workout" ? "dashboard" : "nutrition");
		setFoodPart("hydration");
	}, [bloom, intent, tabLoaded]);
	// Back from a page inside FitZone goes up one level before leaving.
	useFocusEffect(
		useCallback(() => {
			if (!bloom || activeTab === "dashboard") return;
			const sub = BackHandler.addEventListener("hardwareBackPress", () => {
				if (activeTab === "nutrition" && foodPart !== "hydration") setFoodPart("hydration");
				else setActiveTab(activeTab === "history" || activeTab === "insights" ? "statistics" : "dashboard");
				return true;
			});
			return () => sub.remove();
		}, [bloom, activeTab, foodPart]),
	);

	// Show nothing while store is hydrating or tab state is loading
	if (!_hasHydrated || !tabLoaded) {
		return null;
	}

	if (!isWorkoutEnabled) {
		return null;
	}

	const handleTabChange = (tab: TabType) => {
		const tabIndex = tabs.findIndex((t) => t.key === tab);
		// Spring re-targets from the indicator's live position on rapid taps.
		Animated.spring(tabIndicatorAnim, {
			toValue: tabIndex,
			...springs.smooth,
			useNativeDriver: true,
		}).start();
		setActiveTab(tab);
	};

	// Check if user can start a new workout based on subscription
	const handleStartWorkout = () => {
		const monthlyCount = getCurrentMonthWorkoutCount();
		if (!subscriptionCheck.canLogWorkout(monthlyCount)) {
			subscriptionCheck.showUpgradeAlert(
				"Workout Limit Reached",
				`Your plan allows ${subscriptionCheck.limits.maxWorkouts} workouts per month. Upgrade for unlimited workouts.`,
			);
			return;
		}
		setShowActiveWorkout(true);
		setWorkoutKey((k) => k + 1);
	};

	// Bloom keeps three sections in reach; the rest open from inside them.
	const main = activeTab === "nutrition" || activeTab === "statistics" ? activeTab : "dashboard";
	const bloomNav = (color: string) => (
		<Sections
			items={[
				{ key: "dashboard", label: "Train" },
				{ key: "nutrition", label: "Food" },
				{ key: "statistics", label: "Progress" },
			]}
			active={main}
			onChange={(key) => handleTabChange(key as TabType)}
			color={color}
			accent={theme.primary}
		/>
	);

	const renderTabContent = () => {
		const gender = fitnessProfile?.gender || "male";
		switch (activeTab) {
			case "dashboard":
				return (
					<WorkoutDashboard
						theme={theme}
						onStartWorkout={handleStartWorkout}
						onNavigateToTab={handleTabChange}
						subscriptionCheck={subscriptionCheck}
						nav={bloom ? bloomNav("#FFFFFF") : undefined}
					/>
				);
			case "nutrition":
				return <NutriPlan theme={theme} part={foodPart} onPart={setFoodPart} nav={bloom ? bloomNav("#FFFFFF") : undefined} />;
			case "statistics":
				return (
					<WorkoutStatistics
						theme={theme}
						gender={gender}
						subscriptionCheck={subscriptionCheck}
					/>
				);
			case "plans":
				return (
					<WorkoutPlans
						theme={theme}
						onStartWorkout={handleStartWorkout}
						subscriptionCheck={subscriptionCheck}
						currentPlanCount={workoutPlans.length}
					/>
				);
			case "history":
				return (
					<WorkoutHistory theme={theme} subscriptionCheck={subscriptionCheck} />
				);
			case "insights":
				return (
					<PremiumFeatureGate feature="AI Insights" requiredPlan="pro">
						<WorkoutAIInsights theme={theme} />
					</PremiumFeatureGate>
				);
			default:
				return (
					<WorkoutDashboard
						theme={theme}
						onStartWorkout={handleStartWorkout}
						onNavigateToTab={handleTabChange}
						subscriptionCheck={subscriptionCheck}
					/>
				);
		}
	};

	if (bloom) {
		const BACK: Partial<Record<TabType, { title: string; to: TabType }>> = {
			plans: { title: "Plans", to: "dashboard" },
			history: { title: "All workouts", to: "statistics" },
			insights: { title: "Coach", to: "statistics" },
		};
		const inFood = activeTab === "nutrition" && foodPart !== "hydration";
		const back = inFood
			? { title: FOOD_PAGES[foodPart] ?? "Food", to: "nutrition" as TabType }
			: BACK[activeTab];
		return (
			<View style={styles.container}>
				<LinkedPart onOpen={openLinked} />
				{activeTab !== "dashboard" && (activeTab !== "nutrition" || inFood) && (
					<PageHeader
						title={back?.title ?? "Progress"}
						onBack={inFood ? () => setFoodPart("hydration") : back ? () => handleTabChange(back.to) : undefined}
						nav={back ? undefined : bloomNav(theme.text)}
						right={
							activeTab === "statistics" ? (
								<>
									<HeaderLink label="Workouts" onPress={() => handleTabChange("history")} />
									<HeaderLink label="Coach" onPress={() => handleTabChange("insights")} />
								</>
							) : undefined
						}
					/>
				)}
				<View style={{ flex: 1 }}>{renderTabContent()}</View>
				<Modal
					key={workoutKey}
					visible={showActiveWorkout || !!currentSession}
					animationType="slide"
					onRequestClose={() => workoutBack.current?.()}
					statusBarTranslucent
					navigationBarTranslucent
				>
					<ActiveWorkoutScreen theme={theme} onClose={() => setShowActiveWorkout(false)} backRef={workoutBack} />
				</Modal>
			</View>
		);
	}

	const tabWidth = (width - 32) / tabs.length;
	const translateX = tabIndicatorAnim.interpolate({
		inputRange: tabs.map((_, i) => i),
		outputRange: tabs.map((_, i) => i * tabWidth),
	});

	return (
		<View style={styles.container}>
			<LinkedPart onOpen={openLinked} />
			<StatusBar
				barStyle={isDark ? "light-content" : "dark-content"}
				backgroundColor={theme.background}
			/>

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
				currentModule="workout"
				onCloseDrawer={() => setDrawerOpen(false)}
			/>

			{/* Header - Same style as Habits page */}
			<View style={styles.header}>
				<Text style={styles.headerTitle}>FitZone</Text>
				<View style={styles.headerActions}>
					<TouchableOpacity
						onPress={() =>
							router.push({
								pathname: "/(tabs)/profile",
								params: { from: "workout" },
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

			{/* Tab Bar */}
			<View style={styles.tabBar}>
				<Animated.View
					style={[
						styles.tabIndicator,
						{
							width: tabWidth - 8,
							transform: [{ translateX }],
						},
					]}
				/>
				{tabs.map((tab) => (
					<TouchableOpacity
						key={tab.key}
						style={styles.tab}
						onPress={() => handleTabChange(tab.key)}
					>
						<Ionicons
							name={tab.icon as any}
							size={20}
							color={activeTab === tab.key ? theme.primary : theme.textMuted}
						/>
						<Text
							style={[
								styles.tabLabel,
								activeTab === tab.key && styles.tabLabelActive,
							]}
						>
							{tab.label}
						</Text>
					</TouchableOpacity>
				))}
			</View>

			{/* Tab Content */}
			<View style={styles.content}>{renderTabContent()}</View>

			{/* Active Workout Modal */}
			<Modal
				visible={showActiveWorkout || !!currentSession}
				animationType="slide"
				presentationStyle="fullScreen"
			>
				<SafeAreaView style={styles.container}>
					<ActiveWorkoutScreen
						theme={theme}
						onClose={() => setShowActiveWorkout(false)}
					/>
				</SafeAreaView>
			</Modal>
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
		tabBar: {
			flexDirection: "row",
			marginHorizontal: 16,
			backgroundColor: theme.surface,
			borderRadius: 16,
			padding: 4,
			marginBottom: 16,
			position: "relative",
		},
		tabIndicator: {
			position: "absolute",
			top: 4,
			left: 4,
			height: "100%",
			backgroundColor: theme.primary + "20",
			borderRadius: 12,
		},
		tab: {
			flex: 1,
			alignItems: "center",
			paddingVertical: 12,
			gap: 4,
		},
		tabLabel: {
			fontSize: 11,
			fontWeight: "500",
			color: theme.textMuted,
		},
		tabLabelActive: {
			color: theme.primary,
			fontWeight: "600",
		},
		content: {
			flex: 1,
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
			backgroundColor: theme.success + "20",
			justifyContent: "center",
			alignItems: "center",
		},
		drawerItemActive: {
			backgroundColor: theme.success + "15",
			borderWidth: 1,
			borderColor: theme.success + "30",
		},
		drawerItemTextActive: {
			color: theme.success,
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
