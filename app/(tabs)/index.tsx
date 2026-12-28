import { BackHandler } from "@/src/utils/back";
import { Alert } from "@/src/components/CustomAlert";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	Animated,
	Dimensions,
	useWindowDimensions,
	Image,
	RefreshControl,
	ScrollView,
	StatusBar,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import Reanimated, {
	Easing,
	FadeIn,
	FadeOut,
	ReduceMotion,
	withTiming,
} from "react-native-reanimated";

import { BloomHabitRow } from "@/src/components/bloom/BloomHabitRow";
import { BloomHero } from "@/src/components/bloom/BloomHero";
import { MyCharacterAvatar } from "@/src/components/bloom/CharacterArt";
import { PressableScale } from "@/src/components/PressableScale";

import { HabitFormModal, HabitFormValues } from "@/src/components/habits/HabitFormModal";
import { BloomHabits } from "@/src/components/bloom/habits/BloomHabits";
import { HabitLibrary, Pick as PresetPick } from "@/src/components/bloom/habits/HabitLibrary";
import { ManageHabits } from "@/src/components/bloom/habits/ManageHabits";
import { useBloomUi, useGoHome } from "@/src/context/bloomUiStore";
import { presetFrequency } from "@/src/data/habitPresets";
import { LoadingState } from "@/src/components/LoadingState";
import { useSubscriptionCheck } from "@/src/components/PremiumFeatureGate";
import { SharedDrawer } from "@/src/components/SharedDrawer";
import { DrawerScrim } from "@/src/components/DrawerScrim";
import { springDrawer } from "@/src/utils/motion";
import { useAuthStore } from "@/src/context/authStore";
import { useIsBloom } from "@/src/context/gameStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { Theme, useColors, useTheme } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { useGameProgress } from "@/src/hooks/useGameProgress";
import { useModuleRefresh } from "@/src/hooks/useModuleRefresh";
import { NotificationService } from "@/src/services/notificationService";
import { Habit, HabitLog } from "@/src/types";
import { generateUUID } from "@/src/utils/uuid";
import { useRouter } from "expo-router";
import { useModuleRedirect } from "@/src/hooks/useModuleRedirect";
import { createStyles } from "@/src/styles/habitsScreen.styles";

const { width } = Dimensions.get("window");

/** A library habit in the shape the form saves. */
const presetValues = ({ preset, group }: { preset: PresetPick["preset"]; group: { color: string } }): HabitFormValues => ({
	name: preset.name,
	description: preset.why,
	question: preset.question,
	color: group.color,
	icon: preset.icon,
	type: "yesno",
	frequency: presetFrequency(preset),
	notificationTime: preset.times?.[0] ?? preset.time,
	reminderTime: preset.time,
	notificationEnabled: true,
	alarmEnabled: false,
});

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Progress Ring Component for habit icons
const ProgressRing = ({
	progress,
	size,
	strokeWidth,
	color,
	backgroundColor,
	children,
}: {
	progress: number;
	size: number;
	strokeWidth: number;
	color: string;
	backgroundColor: string;
	children?: React.ReactNode;
}) => {
	const radius = (size - strokeWidth) / 2;
	const circumference = radius * 2 * Math.PI;
	const strokeDashoffset = circumference - (progress / 100) * circumference;

	return (
		<View
			style={{
				width: size,
				height: size,
				justifyContent: "center",
				alignItems: "center",
			}}
		>
			<Svg width={size} height={size} style={{ position: "absolute" }}>
				<Circle
					stroke={backgroundColor}
					fill="none"
					cx={size / 2}
					cy={size / 2}
					r={radius}
					strokeWidth={strokeWidth}
				/>
				<Circle
					stroke={color}
					fill="none"
					cx={size / 2}
					cy={size / 2}
					r={radius}
					strokeWidth={strokeWidth}
					strokeDasharray={`${circumference} ${circumference}`}
					strokeDashoffset={strokeDashoffset}
					strokeLinecap="round"
					transform={`rotate(-90 ${size / 2} ${size / 2})`}
				/>
			</Svg>
			{children}
		</View>
	);
};

// Popover grows from its trigger (top-right filter icon): 0.95 → 1 with a strong
// ease-out, never from scale(0). Reduced motion falls back to a plain fade.
const sortMenuEnter = () => {
	"worklet";
	const cfg = {
		duration: 180,
		easing: Easing.bezier(0.23, 1, 0.32, 1),
		reduceMotion: ReduceMotion.System,
	};
	return {
		initialValues: { opacity: 0, transform: [{ scale: 0.95 }] },
		animations: {
			opacity: withTiming(1, cfg),
			transform: [{ scale: withTiming(1, cfg) }],
		},
	};
};

// Header icons are ~22dp; pad each to the 44dp minimum touch target
// without changing the layout.
const HEADER_HIT_SLOP = { top: 11, bottom: 11, left: 6, right: 6 };

// Kept as it is while the pages around it change (memo), or arriving here draws it all again.
export default memo(DashboardScreen);

function DashboardScreen() {
	const router = useRouter();
	const { isDark, toggleTheme } = useTheme();
	const theme = useColors();
	const { isModuleEnabled, _hasHydrated } = useModuleStore();
	const { limits, canAddHabit, showUpgradeAlert, isUnlimited } =
		useSubscriptionCheck();

	// Check if module is disabled
	const isHabitsEnabled = isModuleEnabled("habits");

	const {
		habits,
		addHabit,
		deleteHabit,
		archiveHabit,
		logHabitCompletion,
		toggleHabitForDate,
		calculateStats,
		stats,
		logs,
		getActiveHabits,
		getArchivedHabits,
		unarchiveHabit,
		searchHabits,
		isHabitCompletedOnDate,
		getProgressForDate,
		isLoading,
	} = useHabitStore();
	const { profile: authProfile, user } = useAuthStore();
	const bloom = useIsBloom();
	const game = useGameProgress();
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [modalVisible, setModalVisible] = useState(false);
	const [selectedDate, setSelectedDate] = useState(new Date());
	const [searchQuery, setSearchQuery] = useState("");
	const [showSortMenu, setShowSortMenu] = useState(false);
	const [sortBy, setSortBy] = useState<
		"manual" | "name" | "color" | "score" | "status" | "created"
	>("manual");
	const [drawerAnim] = useState(new Animated.Value(-width * 0.8));
	const [daysOffset, setDaysOffset] = useState(0); // For scrollable date navigation
	const [viewMode, setViewMode] = useState<"week" | "grid">("week"); // Habit view mode
	const [gridZoom, setGridZoom] = useState(1); // Grid view zoom level (0.5 to 2)
	const [showArchived, setShowArchived] = useState(false);
	// Bloom: the library, a preset opened in the form, and the "All habits" page.
	const [libraryOpen, setLibraryOpen] = useState(false);
	const [preset, setPreset] = useState<HabitFormValues | null>(null);
	const [managing, setManaging] = useState(false);
	useGoHome("/", () => setManaging(false));
	const intent = useBloomUi((s) => s.intent);
	useEffect(() => {
		if (!bloom || intent !== "habit") return;
		setLibraryOpen(true);
		useBloomUi.getState().setIntent(null);
	}, [bloom, intent]);
	// A habit taken from a book, opened in the form to be looked over first.
	const seed = useBloomUi((s) => s.seed);
	useEffect(() => {
		if (!bloom || !seed) return;
		setPreset(presetValues({ preset: seed.preset, group: seed }));
		setModalVisible(true);
		useBloomUi.getState().setSeed(null);
	}, [bloom, seed]);
	useEffect(() => {
		if (!managing) return;
		const sub = BackHandler.addEventListener("hardwareBackPress", () => {
			setManaging(false);
			return true;
		});
		return () => sub.remove();
	}, [managing]);

	// Load view mode preference on mount
	useEffect(() => {
		AsyncStorage.getItem("habit_view_mode").then((mode) => {
			if (mode === "week" || mode === "grid") {
				setViewMode(mode);
			}
		});
		AsyncStorage.getItem("habit_grid_zoom").then((zoom) => {
			if (zoom) {
				const parsedZoom = parseFloat(zoom);
				if (parsedZoom >= 0.5 && parsedZoom <= 2) {
					setGridZoom(parsedZoom);
				}
			}
		});
	}, []);

	// Save view mode preference when changed
	const toggleViewMode = useCallback(() => {
		const newMode = viewMode === "week" ? "grid" : "week";
		setViewMode(newMode);
		AsyncStorage.setItem("habit_view_mode", newMode);
	}, [viewMode]);

	const { refreshing, onRefresh } = useModuleRefresh("habits");
	const activeHabits = getActiveHabits();
	const archivedHabits = getArchivedHabits();

	const handleRestoreHabit = async (habit: Habit) => {
		// Restoring puts the habit back into the active count, so it has to pass
		// the same plan limit that creating one does.
		if (!canAddHabit(activeHabits.length)) {
			const limitText = isUnlimited(limits.maxHabits)
				? "unlimited"
				: limits.maxHabits.toString();
			showUpgradeAlert(
				"Habit Limit Reached",
				`Your plan allows up to ${limitText} active habits. Upgrade your plan to restore this one.`,
			);
			return;
		}

		await unarchiveHabit(habit.id);

		// Archiving cancelled this habit's reminders, so put them back.
		if (habit.notificationEnabled && habit.notificationTime) {
			try {
				await NotificationService.scheduleHabitReminders(habit);
			} catch (error) {
				console.error("Failed to reschedule reminders on restore:", error);
			}
		}
	};

	const handleDeleteArchivedHabit = (habit: Habit) => {
		Alert.alert(
			"Delete Permanently",
			`Delete "${habit.name}" and all of its history? This cannot be undone.`,
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Delete",
					style: "destructive",
					onPress: async () => {
						await NotificationService.cancelHabitNotifications(habit.id);
						deleteHabit(habit.id);
					},
				},
			],
		);
	};

	// Sort habits based on selected sort option
	const sortedHabits = useMemo(() => {
		const habitsToSort = [...activeHabits];

		switch (sortBy) {
			case "name":
				return habitsToSort.sort((a, b) => a.name.localeCompare(b.name));
			case "color":
				return habitsToSort.sort((a, b) => a.color.localeCompare(b.color));
			case "score":
				// Sort by completion rate (highest first)
				return habitsToSort.sort((a, b) => {
					const aLogs = logs.filter((l: HabitLog) => l.habitId === a.id).length;
					const bLogs = logs.filter((l: HabitLog) => l.habitId === b.id).length;
					return bLogs - aLogs;
				});
			case "status": {
				// Completed today first, then incomplete.
				const now = new Date();
				return habitsToSort.sort((a, b) => {
					const aCompleted = isHabitCompletedOnDate(a.id, now) ? 1 : 0;
					const bCompleted = isHabitCompletedOnDate(b.id, now) ? 1 : 0;
					return bCompleted - aCompleted;
				});
			}
			case "created":
				// Newest first
				return habitsToSort.sort(
					(a, b) =>
						new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
				);
			case "manual":
			default:
				return habitsToSort;
		}
	}, [activeHabits, sortBy, logs, isHabitCompletedOnDate]);

	const displayedHabits = sortedHabits;
	const today = new Date();

	// Bloom: one petal per habit due today, open as far as it's done.
	const petals = displayedHabits.flatMap((habit) => {
		const { done, target } = game.perHabit.get(habit.id) ?? { done: 0, target: 0 };
		if (target === 0 && done === 0) return [];
		return [{ key: habit.id, color: habit.color, progress: Math.min(1, done / Math.max(1, target)) }];
	});
	const openProfile = () => router.push({ pathname: "/(tabs)/profile", params: { from: "habits" } });

	const userName =
		authProfile?.full_name || user?.email?.split("@")[0] || "User";

	// Get workout stats
	const { getWorkoutStats, workoutPlans, activePlanId } = useWorkoutStore();
	const workoutStats = getWorkoutStats();

	// Calculate monthly progress for a habit (percentage of days completed this month)
	const getMonthlyProgress = useCallback(
		(habitId: string) => {
			const now = new Date();
			const year = now.getFullYear();
			const month = now.getMonth();

			// Get total days in current month
			const daysInMonth = new Date(year, month + 1, 0).getDate();

			// Get unique completed days this month (not just log count)
			const completedDays = new Set<string>();

			logs.forEach((log: HabitLog) => {
				if (log.habitId !== habitId) return;
				const logDate = new Date(log.completedAt);
				if (logDate.getFullYear() === year && logDate.getMonth() === month) {
					// Store day as string to ensure uniqueness
					completedDays.add(logDate.getDate().toString());
				}
			});

			// Calculate percentage (unique days completed / total days in month)
			const progress = Math.min(
				100,
				Math.round((completedDays.size / daysInMonth) * 100),
			);
			return progress;
		},
		[logs],
	);

	const handleCompleteHabit = useCallback(
		(habitId: string) => {
			logHabitCompletion(habitId);
			calculateStats(habitId);
		},
		[logHabitCompletion, calculateStats],
	);

	// Animate drawer
	useEffect(() => {
		springDrawer(drawerAnim, drawerOpen, width * 0.8);
	}, [drawerOpen]);

	// A hook, so it has to run before the early returns below.
	useModuleRedirect("habits");

	// Show nothing while store is hydrating to prevent flash
	if (!_hasHydrated) {
		return null;
	}

	if (!isHabitsEnabled) {
		return null;
	}

	const getWeekDates = () => {
		const dates = [];
		const startOfWeek = new Date(today);
		startOfWeek.setDate(today.getDate() - today.getDay());
		for (let i = 0; i < 7; i++) {
			const date = new Date(startOfWeek);
			date.setDate(startOfWeek.getDate() + i);
			dates.push(date);
		}
		return dates;
	};

	const weekDates = getWeekDates();
	const isSelected = (date: Date) =>
		date.toDateString() === selectedDate.toDateString();
	const isToday = (date: Date) => date.toDateString() === today.toDateString();

	const handleHabitLongPress = (habit: Habit) => {
		Alert.alert(habit.name, "What would you like to do?", [
			{ text: "Cancel", style: "cancel" },
			{
				text: "Archive",
				onPress: async () => {
					await NotificationService.cancelHabitNotifications(habit.id);
					await archiveHabit(habit.id);
					setShowArchived(true);
				},
			},
			{
				text: "Delete",
				style: "destructive",
				onPress: async () => {
					await NotificationService.cancelHabitNotifications(habit.id);
					deleteHabit(habit.id);
				},
			},
		]);
	};

	const getLast5Days = () => {
		const days = [];
		for (let i = 0; i < 5; i++) {
			const date = new Date(today);
			date.setDate(today.getDate() - i - daysOffset);
			days.push(date);
		}
		return days;
	};

	// Navigate to previous/next days
	const goToPreviousDays = () => {
		setDaysOffset((prev) => prev + 5);
	};

	const goToNextDays = () => {
		setDaysOffset((prev) => Math.max(0, prev - 5));
	};

	const goToToday = () => {
		setDaysOffset(0);
	};

	const getGreeting = () => {
		const hour = today.getHours();
		if (hour < 12) return "Good Morning";
		if (hour < 17) return "Good Afternoon";
		return "Good Evening";
	};

	const getCompletionRate = () => {
		if (activeHabits.length === 0) return 0;
		const completed = activeHabits.filter((h: Habit) =>
			isHabitCompletedOnDate(h.id, today),
		).length;
		return Math.round((completed / activeHabits.length) * 100);
	};

	/** Saves a new habit from the form or the library. False when the plan is full. */
	const createHabit = async (values: HabitFormValues): Promise<boolean> => {
			// Check habit limit based on subscription plan (dynamic from DB)
			if (!canAddHabit(getActiveHabits().length)) {
				const limitText = isUnlimited(limits.maxHabits)
					? "unlimited"
					: limits.maxHabits.toString();
				showUpgradeAlert(
					"Habit Limit Reached",
					`Your plan allows up to ${limitText} habits. Upgrade your plan for more habits.`,
				);
				return false;
			}

			const habit: Habit = {
				...values,
				id: generateUUID(),
				question: values.question || `Did you complete ${values.name}?`,
				ringtoneEnabled: true,
				isArchived: false,
				createdAt: new Date(),
				updatedAt: new Date(),
			};
			await addHabit(habit);
			// Schedule reminders if enabled
			if (habit.notificationEnabled && habit.notificationTime) {
				try {
					const ids =
						await NotificationService.scheduleHabitReminders(habit);
					console.log(
						`✅ ${ids.length} reminder(s) scheduled for ${habit.name}`,
					);
				} catch (error) {
					console.error("Failed to schedule notification:", error);
				}
			}
		return true;
	};

	const styles = createStyles(theme);

	// First load only: a refresh keeps the existing content on screen.
	if (isLoading && habits.length === 0) {
		return <LoadingState label="Loading your habits…" />;
	}

	const openHabit = (habit: Habit) =>
		router.push({ pathname: "/(tabs)/statistics", params: { habitId: habit.id } } as any);

	if (bloom) {
		const form = (
			<>
				<HabitFormModal
					visible={modalVisible}
					preset={preset}
					onClose={() => {
						setModalVisible(false);
						setPreset(null);
					}}
					onSubmit={async (values) => {
						await createHabit(values);
					}}
				/>
				<HabitLibrary
					visible={libraryOpen}
					taken={new Set(activeHabits.map((h) => h.name.trim().toLowerCase()))}
					onClose={() => setLibraryOpen(false)}
					onAdd={async (picks) => {
						let added = 0;
						for (const pick of picks) {
							if (!(await createHabit(presetValues(pick)))) {
								setLibraryOpen(false);
								break;
							}
							added++;
						}
						return added;
					}}
					onEdit={(pick) => {
						setLibraryOpen(false);
						setPreset(presetValues(pick));
						setModalVisible(true);
					}}
					onBlank={() => {
						setLibraryOpen(false);
						setPreset(null);
						setModalVisible(true);
					}}
				/>
			</>
		);
		return managing ? (
			<>
				<ManageHabits
					habits={displayedHabits}
					archived={archivedHabits}
					sortBy={sortBy}
					onSort={setSortBy}
					today={game.perHabit}
					progress={getProgressForDate}
					onToggle={toggleHabitForDate}
					onOpen={openHabit}
					onHold={handleHabitLongPress}
					onRestore={handleRestoreHabit}
					onDelete={handleDeleteArchivedHabit}
					onInsights={() => router.push("/(tabs)/habit-insights")}
					onBack={() => setManaging(false)}
					month={(habit) => (
						<HabitGridItem
							habit={habit}
							isHabitCompletedOnDate={isHabitCompletedOnDate}
							getProgressForDate={getProgressForDate}
							logsLength={logs.length}
							onToggleDate={(date) => toggleHabitForDate(habit.id, date)}
							onHabitPress={() => openHabit(habit)}
							onLongPress={() => handleHabitLongPress(habit)}
							theme={theme}
							isDark={isDark}
							zoomLevel={gridZoom}
						/>
					)}
				/>
				{form}
			</>
		) : (
			<>
				<BloomHabits
					firstName={userName.split(" ")[0]}
					habits={displayedHabits}
					progress={getProgressForDate}
					onToggle={toggleHabitForDate}
					onOpen={openHabit}
					onHold={handleHabitLongPress}
					onAdd={() => setLibraryOpen(true)}
					onManage={() => setManaging(true)}
					refreshing={refreshing}
					onRefresh={onRefresh}
				/>
				{form}
			</>
		);
	}

	return (
		<View style={styles.container}>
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
				currentModule="habits"
				onCloseDrawer={() => setDrawerOpen(false)}
			/>

			<ScrollView
				style={styles.scrollView}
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
				{/* Habits Section with Day Headers */}
				<View style={styles.habitsSection}>
					{/* Header Row with Days */}
					<View style={styles.habitTableHeader}>
						<Text style={styles.habitsTitle}>Daily Rituals</Text>
						{/* Header Actions */}
						<View style={styles.headerActions}>
							<TouchableOpacity
								hitSlop={HEADER_HIT_SLOP} onPress={toggleViewMode}>
								<Ionicons
									name={viewMode === "week" ? "grid-outline" : "list-outline"}
									size={22}
									color={theme.text}
								/>
							</TouchableOpacity>
							<TouchableOpacity
								hitSlop={HEADER_HIT_SLOP} onPress={() => setModalVisible(true)}>
								<Ionicons name="add" size={24} color={theme.text} />
							</TouchableOpacity>
							<TouchableOpacity
								hitSlop={HEADER_HIT_SLOP}
								onPress={() => router.push("/(tabs)/habit-insights")}
							>
								<Ionicons name="sparkles" size={21} color={theme.text} />
							</TouchableOpacity>
							<View>
								<TouchableOpacity
								hitSlop={HEADER_HIT_SLOP}
									onPress={() => setShowSortMenu(!showSortMenu)}
								>
									<Ionicons
										name="filter"
										size={22}
										color={sortBy !== "manual" ? theme.primary : theme.text}
									/>
								</TouchableOpacity>
							</View>
							<TouchableOpacity
								hitSlop={HEADER_HIT_SLOP}
								onPress={openProfile}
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
							<TouchableOpacity
								hitSlop={HEADER_HIT_SLOP} onPress={() => setDrawerOpen(true)}>
								<Ionicons
									name="ellipsis-vertical"
									size={22}
									color={theme.text}
								/>
							</TouchableOpacity>
						</View>
					</View>

					{bloom && displayedHabits.length > 0 && (
						<View style={{ paddingHorizontal: 16 }}>
							<BloomHero petals={petals} onPress={openProfile} />
						</View>
					)}

					{/* Day Headers Row - only shown in week view */}
					{viewMode === "week" && (
						<View style={styles.dayHeaders}>
							{/* Left side: navigation arrows and back to today */}
							<View style={styles.dateNavLeft}>
								<TouchableOpacity
									style={styles.dateNavButton}
									onPress={goToPreviousDays}
								>
									<Ionicons
										name="chevron-back"
										size={18}
										color={theme.textSecondary}
									/>
								</TouchableOpacity>
								<TouchableOpacity
									style={[
										styles.dateNavButton,
										daysOffset === 0 && styles.dateNavButtonDisabled,
									]}
									onPress={goToNextDays}
									disabled={daysOffset === 0}
								>
									<Ionicons
										name="chevron-forward"
										size={18}
										color={
											daysOffset === 0 ? theme.textMuted : theme.textSecondary
										}
									/>
								</TouchableOpacity>
								{daysOffset > 0 && (
									<TouchableOpacity
										style={styles.backToTodayButton}
										onPress={goToToday}
									>
										<Text style={styles.backToTodayText}>Today</Text>
									</TouchableOpacity>
								)}
							</View>

							{/* Right side: day columns matching habit checkboxes */}
							<View style={styles.dayHeadersRight}>
								{getLast5Days().map((date, index) => {
									const isTodayDate =
										date.toDateString() === today.toDateString();
									return (
										<View
											key={index}
											style={[
												styles.dayHeader,
												isTodayDate && styles.dayHeaderToday,
											]}
										>
											<Text
												style={[
													styles.dayHeaderText,
													isTodayDate && styles.dayHeaderTextToday,
												]}
											>
												{DAYS[date.getDay()].substring(0, 3).toUpperCase()}
											</Text>
											<Text
												style={[
													styles.dayHeaderNumber,
													isTodayDate && styles.dayHeaderNumberToday,
												]}
											>
												{date.getDate()}
											</Text>
										</View>
									);
								})}
							</View>
						</View>
					)}

					{displayedHabits.length === 0 ? (
						<TouchableOpacity
							style={styles.emptyState}
							onPress={() => setModalVisible(true)}
						>
							<View style={styles.emptyIcon}>
								<Ionicons
									name="leaf-outline"
									size={48}
									color={theme.textMuted}
								/>
							</View>
							<Text style={styles.emptyTitle}>No habits yet</Text>
							<Text style={styles.emptySubtitle}>
								Tap + to create your first habit
							</Text>
						</TouchableOpacity>
					) : viewMode === "week" ? (
						<ScrollView
							style={styles.habitsList}
							nestedScrollEnabled={true}
							showsVerticalScrollIndicator={false}
						>
							{bloom && displayedHabits.map((habit: Habit) => (
								<BloomHabitRow
									key={habit.id}
									habit={habit}
									days={getLast5Days()}
									today={game.perHabit.get(habit.id)}
									getProgressForDate={getProgressForDate}
									onToggleDate={(date) => toggleHabitForDate(habit.id, date)}
									onPress={() =>
										router.push({
											pathname: "/(tabs)/statistics",
											params: { habitId: habit.id },
										} as any)
									}
									onLongPress={() => handleHabitLongPress(habit)}
									theme={theme}
								/>
							))}
							{!bloom && displayedHabits.map((habit: Habit) => (
								<HabitRowItem
									key={habit.id}
									habit={habit}
									last5Days={getLast5Days()}
									isHabitCompletedOnDate={isHabitCompletedOnDate}
									getProgressForDate={getProgressForDate}
									logsLength={logs.length}
									onToggleDate={(date) => toggleHabitForDate(habit.id, date)}
									onHabitPress={() =>
										router.push({
											pathname: "/(tabs)/statistics",
											params: { habitId: habit.id },
										} as any)
									}
									onLongPress={() => handleHabitLongPress(habit)}
									theme={theme}
								/>
							))}
						</ScrollView>
					) : (
						<ScrollView
							style={styles.habitsList}
							nestedScrollEnabled={true}
							showsVerticalScrollIndicator={false}
						>
							{displayedHabits.map((habit: Habit) => (
								<HabitGridItem
									key={habit.id}
									habit={habit}
									isHabitCompletedOnDate={isHabitCompletedOnDate}
									getProgressForDate={getProgressForDate}
									logsLength={logs.length}
									onToggleDate={(date) => toggleHabitForDate(habit.id, date)}
									onHabitPress={() =>
										router.push({
											pathname: "/(tabs)/statistics",
											params: { habitId: habit.id },
										} as any)
									}
									onLongPress={() => handleHabitLongPress(habit)}
									theme={theme}
									isDark={isDark}
									zoomLevel={gridZoom}
								/>
							))}
						</ScrollView>
					)}
				</View>

				{/* Archived Habits */}
				{archivedHabits.length > 0 && (
					<View style={styles.archivedSection}>
						<TouchableOpacity
							style={styles.archivedHeader}
							onPress={() => setShowArchived(!showArchived)}
							activeOpacity={0.7}
						>
							<Ionicons
								name="archive-outline"
								size={18}
								color={theme.textSecondary}
							/>
							<Text style={styles.archivedTitle}>
								Archived ({archivedHabits.length})
							</Text>
							<Ionicons
								name={showArchived ? "chevron-up" : "chevron-down"}
								size={18}
								color={theme.textSecondary}
							/>
						</TouchableOpacity>

						{showArchived &&
							archivedHabits.map((habit: Habit) => (
								<View key={habit.id} style={styles.archivedItem}>
									<View
										style={[
											styles.archivedIcon,
											{ backgroundColor: habit.color + "20" },
										]}
									>
										<Ionicons
											name={(habit.icon as any) || "checkmark-circle-outline"}
											size={18}
											color={habit.color}
										/>
									</View>
									<View style={styles.archivedInfo}>
										<Text style={styles.archivedName} numberOfLines={1}>
											{habit.name}
										</Text>
										{habit.archivedAt && (
											<Text style={styles.archivedDate}>
												Archived{" "}
												{new Date(habit.archivedAt).toLocaleDateString()}
											</Text>
										)}
									</View>
									<TouchableOpacity
										style={styles.archivedAction}
										onPress={() => handleRestoreHabit(habit)}
									>
										<Ionicons
											name="arrow-undo-outline"
											size={20}
											color={theme.primary}
										/>
									</TouchableOpacity>
									<TouchableOpacity
										style={styles.archivedAction}
										onPress={() => handleDeleteArchivedHabit(habit)}
									>
										<Ionicons
											name="trash-outline"
											size={20}
											color={theme.error}
										/>
									</TouchableOpacity>
								</View>
							))}
					</View>
				)}
			</ScrollView>

			{/* Sort Menu Popover */}
			{showSortMenu && (
				<>
					<Reanimated.View
						style={styles.sortMenuOverlay}
						entering={FadeIn.duration(150)}
						exiting={FadeOut.duration(120)}
					>
						<TouchableOpacity
							style={{ flex: 1 }}
							activeOpacity={1}
							onPress={() => setShowSortMenu(false)}
						/>
					</Reanimated.View>
					<Reanimated.View
						style={[styles.sortMenuPopover, { transformOrigin: "top right" }]}
						entering={sortMenuEnter}
						exiting={FadeOut.duration(120)}
					>
						<Text style={styles.sortMenuTitle}>Sort By</Text>
						{[
							{
								key: "manual",
								label: "Manually",
								icon: "reorder-four-outline",
							},
							{ key: "name", label: "By Name", icon: "text-outline" },
							{
								key: "color",
								label: "By Color",
								icon: "color-palette-outline",
							},
							{ key: "score", label: "By Score", icon: "trending-up-outline" },
							{
								key: "status",
								label: "By Status",
								icon: "checkmark-done-outline",
							},
							{
								key: "created",
								label: "By Date Created",
								icon: "calendar-outline",
							},
						].map((option) => (
							<TouchableOpacity
								key={option.key}
								style={[
									styles.sortMenuItem,
									sortBy === option.key && styles.sortMenuItemActive,
								]}
								onPress={() => {
									setSortBy(option.key as any);
									setShowSortMenu(false);
								}}
							>
								<Ionicons
									name={option.icon as any}
									size={18}
									color={
										sortBy === option.key ? theme.primary : theme.textSecondary
									}
								/>
								<Text
									style={[
										styles.sortMenuItemText,
										sortBy === option.key && styles.sortMenuItemTextActive,
									]}
								>
									{option.label}
								</Text>
								{sortBy === option.key && (
									<Ionicons name="checkmark" size={18} color={theme.primary} />
								)}
							</TouchableOpacity>
						))}
					</Reanimated.View>
				</>
			)}

			{/* Create Habit Modal */}
			<HabitFormModal
				visible={modalVisible}
				onClose={() => setModalVisible(false)}
				onSubmit={async (values) => {
					await createHabit(values);
				}}
			/>

			{/* Floating Zoom Controls (bottom right) */}
			{viewMode === "grid" && (
				<View
					style={{
						position: "absolute",
						bottom: 24,
						right: 16,
						flexDirection: "column",
						alignItems: "center",
						gap: 8,
						backgroundColor: theme.surface,
						borderRadius: 16,
						padding: 8,
						shadowColor: "#000",
						shadowOffset: { width: 0, height: 2 },
						shadowOpacity: 0.25,
						shadowRadius: 4,
						elevation: 5,
					}}
				>
					<TouchableOpacity
						onPress={() => {
							const newZoom = Math.min(2, gridZoom + 0.25);
							setGridZoom(newZoom);
							AsyncStorage.setItem("habit_grid_zoom", newZoom.toString());
						}}
						disabled={gridZoom >= 2}
						style={{
							padding: 4,
						}}
					>
						<Ionicons
							name="add-circle"
							size={28}
							color={gridZoom >= 2 ? theme.textMuted : theme.primary}
						/>
					</TouchableOpacity>
					<Text
						style={{
							fontSize: 11,
							color: theme.textMuted,
							fontWeight: "600",
						}}
					>
						{Math.round(gridZoom * 100)}%
					</Text>
					<TouchableOpacity
						onPress={() => {
							const newZoom = Math.max(0.5, gridZoom - 0.25);
							setGridZoom(newZoom);
							AsyncStorage.setItem("habit_grid_zoom", newZoom.toString());
						}}
						disabled={gridZoom <= 0.5}
						style={{
							padding: 4,
						}}
					>
						<Ionicons
							name="remove-circle"
							size={28}
							color={gridZoom <= 0.5 ? theme.textMuted : theme.primary}
						/>
					</TouchableOpacity>
				</View>
			)}
		</View>
	);
}

// Helper function to get habit icon
const getHabitIcon = (name: string): string => {
	const n = name.toLowerCase();
	if (n.includes("water") || n.includes("drink")) return "water-outline";
	if (n.includes("read") || n.includes("book")) return "book-outline";
	if (n.includes("exercise") || n.includes("workout") || n.includes("gym"))
		return "barbell-outline";
	if (n.includes("meditat") || n.includes("mindful")) return "leaf-outline";
	if (n.includes("sleep") || n.includes("bed")) return "moon-outline";
	if (n.includes("walk") || n.includes("run")) return "walk-outline";
	if (n.includes("code") || n.includes("program")) return "code-slash-outline";
	if (n.includes("write") || n.includes("journal")) return "pencil-outline";
	if (n.includes("music") || n.includes("piano"))
		return "musical-notes-outline";
	if (n.includes("eat") || n.includes("food") || n.includes("diet"))
		return "nutrition-outline";
	return "checkmark-circle-outline";
};

// Habit Row Item Component - like the reference UI with day checkmarks
interface HabitRowItemProps {
	habit: Habit;
	last5Days: Date[];
	isHabitCompletedOnDate: (habitId: string, date: Date) => boolean;
	getProgressForDate: (
		habitId: string,
		date: Date,
	) => { done: number; target: number };
	logsLength: number; // Used to trigger re-render when logs change
	onToggleDate: (date: Date) => void;
	onHabitPress: () => void;
	onLongPress: () => void;
	theme: Theme;
}

const HabitRowItem: React.FC<HabitRowItemProps> = ({
	habit,
	last5Days,
	isHabitCompletedOnDate,
	getProgressForDate,
	logsLength,
	onToggleDate,
	onHabitPress,
	onLongPress,
	theme,
}) => {
	const today = new Date();
	today.setHours(23, 59, 59, 999); // End of day to include today in progress

	// Calculate 5-day progress
	const fiveDayProgress = useMemo(() => {
		const validDates = last5Days.filter((d) => d <= today);
		if (validDates.length === 0) return 0;

		const completedCount = validDates.filter((date) =>
			isHabitCompletedOnDate(habit.id, date),
		).length;

		return Math.round((completedCount / validDates.length) * 100);
	}, [last5Days, today, habit.id, isHabitCompletedOnDate, logsLength]);

	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "center",
				paddingVertical: 16,
				paddingHorizontal: 4,
				borderBottomWidth: 0.5,
				borderBottomColor: theme.border,
			}}
		>
			{/* Habit icon with progress ring - NOT clickable */}
			<ProgressRing
				progress={fiveDayProgress}
				size={32}
				strokeWidth={3}
				color={habit.color}
				backgroundColor={theme.surfaceLight}
			>
				<View
					style={{
						width: 22,
						height: 22,
						borderRadius: 11,
						backgroundColor: theme.surface,
						justifyContent: "center",
						alignItems: "center",
					}}
				>
					<Ionicons
						name={(habit.icon || "checkmark-circle-outline") as any}
						size={14}
						color={habit.color}
					/>
				</View>
			</ProgressRing>

			{/* Habit name - tap to open statistics */}
			<TouchableOpacity
				style={{ flex: 1, marginLeft: 12 }}
				onPress={onHabitPress}
				onLongPress={onLongPress}
			>
				<Text
					style={{
						fontSize: 15,
						color: habit.color,
						fontWeight: "500",
					}}
					numberOfLines={1}
				>
					{habit.name}
				</Text>
			</TouchableOpacity>

			{/* Day checkmarks - tappable to toggle */}
			<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
				{last5Days.map((date, index) => {
					const { done, target } = getProgressForDate(habit.id, date);
					// target 0 = not scheduled that day: only a real log is a ✓.
					const isCompleted = target === 0 ? done > 0 : done >= target;
					const unscheduled = target === 0 && done === 0;

					return (
						<PressableScale
							key={index}
							hitSlop={{ top: 8, bottom: 8 }}
							style={{
								width: 28,
								alignItems: "center",
								justifyContent: "center",
								paddingVertical: 4,
								paddingHorizontal: 1,
							}}
							onPress={() => onToggleDate(date)}
						>
							{isCompleted ? (
								<Ionicons name="checkmark" size={18} color={habit.color} />
							) : (
								// Counts like "1/24" are wider than the 28px column, which
								// must stay in step with the day headers above. Constrain the
								// Text and let it shrink rather than wrap onto a second line.
								<Text
									numberOfLines={1}
									adjustsFontSizeToFit
									minimumFontScale={0.5}
									style={{
										width: "100%",
										textAlign: "center",
										fontSize: target > 1 ? 11 : 14,
										fontWeight: done > 0 ? "700" : "400",
										color: done > 0 ? habit.color : theme.textMuted,
									}}
								>
									{unscheduled ? "–" : target > 1 ? `${done}/${target}` : "×"}
								</Text>
							)}
						</PressableScale>
					);
				})}
			</View>
		</View>
	);
};

// GitHub-style grid view for habits
interface HabitGridItemProps {
	habit: Habit;
	isHabitCompletedOnDate: (habitId: string, date: Date) => boolean;
	getProgressForDate: (
		habitId: string,
		date: Date,
	) => { done: number; target: number };
	logsLength: number; // Used to trigger re-render when logs change
	onToggleDate: (date: Date) => void;
	onHabitPress: () => void;
	onLongPress: () => void;
	theme: Theme;
	isDark: boolean;
	zoomLevel?: number;
}

const MONTHS_SHORT = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

type GridPeriod = "30d" | "60d" | "90d" | "1y";

const GRID_PERIODS: { key: GridPeriod; label: string; days: number }[] = [
	{ key: "30d", label: "30D", days: 30 },
	{ key: "60d", label: "60D", days: 60 },
	{ key: "90d", label: "90D", days: 90 },
	{ key: "1y", label: "1Y", days: 365 },
];

const HabitGridItem: React.FC<HabitGridItemProps> = ({
	habit,
	isHabitCompletedOnDate,
	getProgressForDate,
	logsLength,
	onToggleDate,
	onHabitPress,
	onLongPress,
	theme,
	isDark,
	zoomLevel = 1,
}) => {
	// Live width - the module-level one is frozen at load and goes stale on rotation.
	const { width } = useWindowDimensions();
	// State for infinite scrolling - number of extra weeks to load to the left
	const [extraWeeks, setExtraWeeks] = useState(0);
	const scrollViewRef = useRef<ScrollView>(null);
	const [hasScrolledToEnd, setHasScrolledToEnd] = useState(false);

	const today = useMemo(() => {
		const d = new Date();
		d.setHours(0, 0, 0, 0);
		return d;
	}, []);

	const horizontalPadding = 32; // 16px left + 16px right
	const availableWidth = width - horizontalPadding;
	const cellGap = 2;

	// Calculate cell size based on zoom level
	const baseCellSize = 9;
	const cellSize = Math.round(baseCellSize * zoomLevel);

	// Base number of weeks that fit on screen
	const baseWeeks = Math.max(
		4,
		Math.floor((availableWidth + cellGap) / (cellSize + cellGap)),
	);

	// Total weeks including extra loaded weeks
	const numWeeks = baseWeeks + extraWeeks;
	const totalDays = numWeeks * 7;
	const weekWidth = cellSize + cellGap;

	// Calculate the actual grid width
	const gridWidth = numWeeks * cellSize + (numWeeks - 1) * cellGap;

	// Generate dates going back to fill the grid, ending on today's day of week position
	const { weeks, monthLabels, allDates } = useMemo(() => {
		const result: Date[] = [];
		const todayDayOfWeek = today.getDay(); // 0 = Sunday

		// Calculate how many days back we need to go
		const completeWeeks = numWeeks - 1;
		const daysToGoBack = completeWeeks * 7 + todayDayOfWeek;

		for (let i = daysToGoBack; i >= 0; i--) {
			const date = new Date(today);
			date.setDate(date.getDate() - i);
			result.push(date);
		}

		// Organize into weeks (columns of 7, starting from Sunday)
		const weeks: (Date | null)[][] = [];
		let currentWeek: (Date | null)[] = [];

		for (let i = 0; i < result.length; i++) {
			currentWeek.push(result[i]);
			if (currentWeek.length === 7) {
				weeks.push(currentWeek);
				currentWeek = [];
			}
		}

		// Add any remaining days in the last partial week
		if (currentWeek.length > 0) {
			while (currentWeek.length < 7) {
				currentWeek.push(null);
			}
			weeks.push(currentWeek);
		}

		// Get month labels with positions
		const monthLabels: { month: string; weekIdx: number }[] = [];
		let lastMonth = -1;

		weeks.forEach((week, weekIdx) => {
			const firstDay = week.find((d) => d !== null);
			if (firstDay) {
				const month = firstDay.getMonth();
				if (month !== lastMonth) {
					monthLabels.push({
						month: MONTHS_SHORT[month],
						weekIdx,
					});
					lastMonth = month;
				}
			}
		});

		return { weeks, monthLabels, allDates: result };
	}, [today, numWeeks]);

	// Scroll to end (most recent) on initial render and when extra weeks change
	useEffect(() => {
		if (scrollViewRef.current && !hasScrolledToEnd) {
			// Small delay to ensure content is rendered
			setTimeout(() => {
				scrollViewRef.current?.scrollToEnd({ animated: false });
				setHasScrolledToEnd(true);
			}, 50);
		}
	}, [hasScrolledToEnd]);

	// When extraWeeks changes, maintain scroll position
	const prevExtraWeeksRef = useRef(extraWeeks);
	useEffect(() => {
		if (extraWeeks > prevExtraWeeksRef.current && scrollViewRef.current) {
			// Calculate how much content was added
			const addedWeeks = extraWeeks - prevExtraWeeksRef.current;
			const addedWidth = addedWeeks * weekWidth;
			// Scroll to maintain position (content was added at the start)
			setTimeout(() => {
				scrollViewRef.current?.scrollTo({ x: addedWidth, animated: false });
			}, 10);
		}
		prevExtraWeeksRef.current = extraWeeks;
	}, [extraWeeks, weekWidth]);

	// Handle scroll to load more weeks when reaching the left edge
	const handleScroll = useCallback((event: any) => {
		const { contentOffset } = event.nativeEvent;
		// If scrolled near the left edge (within 50px), load more weeks
		if (contentOffset.x < 50) {
			setExtraWeeks((prev) => prev + 8); // Load 8 more weeks at a time
		}
	}, []);

	// Calculate progress for visible period (last 30 days for consistency)
	const periodProgress = useMemo(() => {
		// Always calculate for last 30 days regardless of scroll
		const last30Days: Date[] = [];
		for (let i = 29; i >= 0; i--) {
			const date = new Date(today);
			date.setDate(date.getDate() - i);
			last30Days.push(date);
		}

		const completedCount = last30Days.filter((date) =>
			isHabitCompletedOnDate(habit.id, date),
		).length;

		return Math.round((completedCount / 30) * 100);
	}, [today, habit.id, isHabitCompletedOnDate, logsLength]);

	// Get color for a date cell. A "times_per_day" habit shades by how much of
	// the day's target is done, so 3/5 is visibly different from 0/5.
	const getCellColor = (date: Date | null): string => {
		if (!date || date > today) return "transparent";
		const empty = isDark ? "#2d333b" : "#ebedf0";
		const { done, target } = getProgressForDate(habit.id, date);
		// Not scheduled that day (target 0): a bonus log still shows as done,
		// otherwise a faint cell so rest days read differently from misses.
		// Previously 0 >= 0 painted every rest day as fully complete.
		if (target === 0) return done > 0 ? habit.color : empty + "66";
		if (done >= target) return habit.color;
		if (done === 0) return empty;
		// 25% / 50% / 75% alpha bands, as an 8-digit hex suffix.
		const ratio = done / target;
		const alpha = ratio >= 0.75 ? "BF" : ratio >= 0.5 ? "80" : "40";
		return habit.color + alpha;
	};

	// Check if date is today
	const isToday = (date: Date | null): boolean => {
		if (!date) return false;
		return date.toDateString() === today.toDateString();
	};

	return (
		<View
			style={{
				paddingVertical: 12,
				paddingHorizontal: 8,
				borderBottomWidth: 0.5,
				borderBottomColor: theme.border,
			}}
		>
			{/* Header row with habit info */}
			<View
				style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}
			>
				{/* Habit icon with progress ring - shows last 30 days progress */}
				<ProgressRing
					progress={periodProgress}
					size={32}
					strokeWidth={3}
					color={habit.color}
					backgroundColor={theme.surfaceLight}
				>
					<View
						style={{
							width: 22,
							height: 22,
							borderRadius: 11,
							backgroundColor: theme.surface,
							justifyContent: "center",
							alignItems: "center",
						}}
					>
						<Ionicons
							name={(habit.icon || "checkmark-circle-outline") as any}
							size={14}
							color={habit.color}
						/>
					</View>
				</ProgressRing>

				{/* Habit name */}
				<TouchableOpacity
					style={{ flex: 1, marginLeft: 12 }}
					onPress={onHabitPress}
					onLongPress={onLongPress}
				>
					<Text
						style={{
							fontSize: 15,
							color: habit.color,
							fontWeight: "500",
						}}
						numberOfLines={1}
					>
						{habit.name}
					</Text>
				</TouchableOpacity>
			</View>

			{/* Horizontally scrollable grid container */}
			<ScrollView
				ref={scrollViewRef}
				horizontal
				showsHorizontalScrollIndicator={false}
				onScroll={handleScroll}
				scrollEventThrottle={100}
				contentContainerStyle={{
					paddingRight: 8,
				}}
			>
				<View>
					{/* Month labels positioned above grid */}
					<View style={{ flexDirection: "row", marginBottom: 4, height: 12 }}>
						{monthLabels.map((label, idx) => (
							<Text
								key={`${label.month}-${label.weekIdx}`}
								style={{
									fontSize: 9,
									color: theme.textMuted,
									position: "absolute",
									left: label.weekIdx * weekWidth,
								}}
							>
								{label.month}
							</Text>
						))}
					</View>

					{/* Contribution grid */}
					<View style={{ flexDirection: "row", gap: cellGap }}>
						{weeks.map((week, weekIdx) => (
							<View
								key={weekIdx}
								style={{ flexDirection: "column", gap: cellGap }}
							>
								{week.map((date, dayIdx) => (
									<TouchableOpacity
										key={dayIdx}
										onPress={() => date && date <= today && onToggleDate(date)}
										disabled={!date || date > today}
										style={{
											width: cellSize,
											height: cellSize,
											backgroundColor: getCellColor(date),
											borderRadius: cellSize > 6 ? 2 : 1,
											borderWidth: isToday(date) ? 1 : 0,
											borderColor: isToday(date) ? habit.color : "transparent",
										}}
									/>
								))}
							</View>
						))}
					</View>
				</View>
			</ScrollView>

			{/* Progress text */}
			<View
				style={{
					marginTop: 6,
					flexDirection: "row",
					justifyContent: "space-between",
				}}
			>
				<Text style={{ fontSize: 10, color: theme.textMuted }}>
					{periodProgress}% last 30 days
				</Text>
				<Text style={{ fontSize: 9, color: theme.textMuted }}>
					← swipe for more
				</Text>
			</View>
		</View>
	);
};
