import { handleHabitNotificationAction } from "@/src/services/habitReminderActions";
import {
	applyWaterConfig,
	handleWaterNotificationAction,
	loadWaterConfig,
} from "@/src/services/waterReminders";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import {
	DarkTheme,
	DefaultTheme,
	ThemeProvider as NavigationThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import {
	Stack,
	useRootNavigationState,
	useRouter,
	useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { ActivityIndicator, Platform, StatusBar, StyleSheet, View } from "react-native";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import AnnouncementModal from "@/src/components/AnnouncementModal";
import { DesignChooser } from "@/src/components/bloom/DesignChooser";
import { CharacterPeek } from "@/src/components/bloom/CharacterPeek";
import { Moments } from "@/src/components/bloom/moments/Moments";
import { LevelUpOverlay } from "@/src/components/bloom/LevelUpOverlay";
import { AlertProvider } from "@/src/components/CustomAlert";
import { OpeningScreen, OpeningStill } from "@/src/components/OpeningScreen";
import { SafeAreaFrame } from "@/src/components/SafeAreaFrame";
import { SyncStatusBanner } from "@/src/components/SyncStatusBanner";
import { isSupabaseConfigured } from "@/src/config/supabase";
import { BLOOM_FONT_FILES } from "@/src/constants/bloomFonts";
import { useAuthStore } from "@/src/context/authStore";
import { useGameStore } from "@/src/context/gameStore";
import { LeagueSync } from "@/src/context/leagueStore";
import { useHabitStore } from "@/src/context/habitStoreDB";
import { useModuleStore } from "@/src/context/moduleContext";
import { ThemeProvider, useTheme } from "@/src/context/themeContext";
import {
	useTransactionDetectionStore,
	watchDetectionQueue,
} from "@/src/context/transactionDetectionStore";
import { useNavigationPersistence } from "@/src/hooks/useNavigationPersistence";
import { useSyncManager } from "@/src/hooks/useSyncManager";
import { useWidgetSync } from "@/src/widgets/widgetSync";
import { AudioService } from "@/src/services/audioService";
import { useBloomSync } from "@/src/services/bloomSync";
import { useLookSync } from "@/src/services/lookSync";
import { useDayCard } from "@/src/services/dayCard";
import { watchLive } from "@/src/services/liveActivity";
import { preparePushLooks } from "@/src/services/notificationLook";
import { NotificationService } from "@/src/services/notificationService";
import { ensureUpdateChannel, installUpdate } from "@/src/services/appUpdateService";
import { useAutoUpdate } from "@/src/hooks/useAutoUpdate";
import { UpdateProgressSheet } from "@/src/components/UpdateProgressSheet";

export {
	// Catch any errors thrown by the Layout component.
	ErrorBoundary,
} from "expo-router";

export const unstable_settings = {
	initialRouteName: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();
// No fade: Android drops the lotus first and fades only the ground, which dims ours.
SplashScreen.setOptions({ duration: 0, fade: false });

export default function RootLayout() {
	const [fontsLoaded, error] = useFonts({
		SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
		...FontAwesome.font,
		...BLOOM_FONT_FILES,
	});
	// Wait for the saved design too, or Bloom users see a flash of Classic.
	const designLoaded = useGameStore((s) => s.hydrated);
	const loaded = fontsLoaded && designLoaded;
	const switching = useAutoUpdate();

	// Expo Router uses Error Boundaries to catch errors in the navigation tree.
	useEffect(() => {
		if (error) throw error;
	}, [error]);

	// The system's opening screen stays until ours is drawn under it, or there
	// is a blank gap while the first screens mount.
	const showOurs = useCallback(() => void setTimeout(() => SplashScreen.hideAsync(), 60), []);

	// Signed in or not is known, so the first screen is there to be shown.
	const [ready, setReady] = useState(false);
	const [notificationsPermitted, setNotificationsPermitted] = useState(false);
	// Reminders carry the look they were scheduled with, so a change of design
	// schedules them again. Undefined until the first time.
	const design = useGameStore((s) => s.design);
	const rescheduledFor = useRef<typeof design | undefined>(undefined);
	// Subscribed, not read via getState(), so the reschedule effect re-runs the
	// moment the store finishes loading.
	const habitsHasLoaded = useHabitStore((state) => state.hasLoaded);

	// On iPhone the question waits until a habit has a reminder.
	const mayAsk = useHabitStore((s) => Platform.OS !== "ios" || s.habits.some((h) => !h.isArchived && h.notificationEnabled && h.notificationTime));

	// Permissions and handlers only. The rescheduling below deliberately does
	// NOT live here - see the next effect.
	useEffect(() => {
		NotificationService.setNotificationHandler();
		AudioService.setAudioMode();
	}, []);
	useEffect(() => {
		(async () => {
			const permitted = mayAsk ? await NotificationService.requestPermissions() : (await Notifications.getPermissionsAsync()).granted;
			setNotificationsPermitted(permitted);
			console.log(
				permitted
					? "✅ Notification permissions granted"
					: "❌ Notification permissions denied",
			);
		})();
	}, [mayAsk]);

	// Reschedule habit reminders once per launch (and design), but only after the habit store
	// has actually loaded.
	//
	// This used to run on mount with an empty dependency array. At that point
	// `habits` is still [] - the store is not populated until initialize(), which
	// runs later, behind auth, the offline-queue flush and two migrations. So the
	// effect cancelled every scheduled habit reminder, found zero habits, and
	// scheduled nothing. Reminders worked until the next app launch and then
	// stopped for good, with "View Scheduled Reminders" showing an empty list.
	//
	// The blanket cancelAllHabitNotifications() is gone too: scheduleHabitReminders
	// already cancels that habit's own reminders first, and delete/archive cancel
	// theirs. Cancelling everything up front only created a window where a failure
	// left the user with no reminders at all.
	useEffect(() => {
		if (!notificationsPermitted || !habitsHasLoaded) return;
		if (rescheduledFor.current === design) return;
		rescheduledFor.current = design;

		(async () => {
			const { habits } = useHabitStore.getState();
			const activeHabits = habits.filter(
				(h) => !h.isArchived && h.notificationEnabled && h.notificationTime,
			);

			console.log(
				`📱 Rescheduling reminders for ${activeHabits.length} habit(s)`,
			);

			for (const habit of activeHabits) {
				try {
					// No id is persisted: reminders are cancelled by matching the
					// notification's `data.habitId`, so this avoids a DB write per
					// habit on every app launch.
					await NotificationService.scheduleHabitReminders(habit);
				} catch (error) {
					console.error(
						`Failed to reschedule notification for ${habit.name}:`,
						error,
					);
				}
			}

			// Water reminders too, so a fix to their channel or tone reaches
			// reminders scheduled by an older version.
			try {
				const water = await loadWaterConfig();
				if (water.enabled) await applyWaterConfig(water, water.scheduledForGoalMl ?? 2500);
			} catch (error) {
				console.error("Failed to reschedule water reminders:", error);
			}

			await NotificationService.debugListScheduledNotifications();
		})();
	}, [notificationsPermitted, habitsHasLoaded, design]);

	useEffect(() => void preparePushLooks(), [design]);
	useEffect(() => watchLive(), []);

	if (!loaded || switching) {
		return <OpeningStill />;
	}

	return (
		<SafeAreaProvider>
			<ThemeProvider>
				<AlertProvider>
					{/* Android 15+ forces edge-to-edge, so `translucent` is no longer
					    meaningful; the bar is always drawn over the app. */}
					<StatusBar translucent />
					{/* One place applies the system-bar insets for every screen. */}
					<SafeAreaFrame>
						{/* Sits above every screen: the user must be able to see that a
						    change is saved locally but not yet on the server. */}
						<SyncStatusBanner />
						<RootLayoutNav onReady={setReady} />
						<UpdateProgressSheet />
						<AnnouncementModal />
						<CharacterPeek />
						<Moments />
						<LevelUpOverlay />
						<LeagueSync />
						<DesignChooser />
					</SafeAreaFrame>
					<OpeningScreen ready={ready} onShown={showOurs} />
				</AlertProvider>
			</ThemeProvider>
		</SafeAreaProvider>
	);
}

/**
 * Keeps signed-out people out and remembers the last page. Draws nothing: it hears of
 * every page change, and the layout itself must not redraw on each of them.
 */
function RouteGuard({ isInitialized }: { isInitialized: boolean }) {
	const user = useAuthStore((s) => s.user);
	const profile = useAuthStore((s) => s.profile);
	const authLoading = useAuthStore((s) => s.isLoading);
	const segments = useSegments();
	const router = useRouter();
	// Undefined until the root navigator has actually mounted. Dispatching a
	// navigation action before that produces the "not handled by any navigator"
	// warning and the redirect is dropped on the floor.
	const rootNavigationState = useRootNavigationState();
	const navigatorReady = !!rootNavigationState?.key;

	useNavigationPersistence();

	// Handle auth state and route protection
	useEffect(() => {
		if (!isInitialized || authLoading) return;
		// Wait for the navigator. This effect re-runs when navigatorReady flips,
		// so the redirect still happens - just once there is something to receive it.
		if (!navigatorReady) return;

		// Skip auth check if Supabase is not configured (development mode)
		if (!isSupabaseConfigured()) return;

		const inAuthGroup = segments[0] === "auth";
		const inAdminGroup = segments[0] === "admin";
		// The recovery link establishes a real session, so without this the guard
		// would bounce the user into the app before they set a new password.
		const onResetPassword = segments[1] === "reset-password";

		if (!user && !inAuthGroup) {
			// Redirect to login if not authenticated
			router.replace("/auth/login");
		} else if (user && profile && inAuthGroup && !onResetPassword) {
			// Redirect to home if authenticated WITH profile loaded and trying to access auth screens
			// Wait for profile to be loaded before navigating away from auth screens
			router.replace(useModuleStore.getState().getDefaultModuleRoute() as any);
		}
	}, [user, profile, segments, isInitialized, authLoading, navigatorReady]);

	return null;
}

function RootLayoutNav({ onReady }: { onReady: (ready: boolean) => void }) {
	const { isDark, theme } = useTheme();
	const {
		user,
		profile,
		isLoading: authLoading,
		initialize: initializeAuth,
	} = useAuthStore();
	const router = useRouter();
	const [isInitialized, setIsInitialized] = useState(false);
	useEffect(() => {
		if (isInitialized) onReady(true);
	}, [isInitialized, onReady]);

	// Cold start from a "Tap to add" detection: read the launching tap once and
	// open that payment's review sheet. app/+native-intent.ts has already
	// started the app on Money Hub because of the same tap.
	useState(() => {
		try {
			const last = Notifications.getLastNotificationResponse();
			const data = last?.notification.request.content.data;
			if (
				data?.type === "detected_transaction" &&
				typeof data.id === "string" &&
				last?.actionIdentifier !== NotificationService.DETECTED_ACTION_IGNORE
			) {
				Notifications.clearLastNotificationResponse();
				useTransactionDetectionStore.getState().setFocusId(data.id);
			}
		} catch {
			// No notification module (web) - nothing to do.
		}
	});

	// Initialize sync manager - handles fetching/syncing data with Supabase
	const { syncState, isFetching } = useSyncManager();
	useBloomSync(isInitialized ? user?.id : undefined);
	useLookSync(isInitialized ? user?.id : undefined);
	useWidgetSync(theme);
	useDayCard();

	// Initialize auth on mount
	useEffect(() => {
		const init = async () => {
			if (isSupabaseConfigured()) {
				await initializeAuth();
			}
			setIsInitialized(true);
		};
		init();
	}, []);

	// Detected payments: mirror the background queue whenever the app is
	// foregrounded (and run the SMS inbox catch-up).
	useEffect(() => watchDetectionQueue(), []);

	// Tapping a "Tap to add" detection opens Money Hub on its review sheet.
	const openDetectedTransaction = (id: string) => {
		const detection = useTransactionDetectionStore.getState();
		detection.setFocusId(id);
		void detection.refresh();
		router.push("/(tabs)/finance");
	};

	// "Update available" push (scripts/notify-update.mjs): download + install.
	const handleAppUpdate = (data: Record<string, unknown> | undefined) => {
		if (data?.type !== "app_update") return false;
		if (typeof data.version === "string" && typeof data.apkUrl === "string") {
			void installUpdate(data.version, data.apkUrl);
		}
		return true;
	};

	// Cold start from tapping an update push. The listener below isn't attached
	// yet when the launching tap happens, so read it once here.
	useEffect(() => {
		void ensureUpdateChannel();
		try {
			const data = Notifications.getLastNotificationResponse()?.notification.request
				.content.data;
			if (handleAppUpdate(data)) Notifications.clearLastNotificationResponse();
		} catch {
			// No notification module (web).
		}
	}, []);

	// Set up notification response listener (when user taps notification)
	useEffect(() => {
		const subscription = Notifications.addNotificationResponseReceivedListener(
			(response) => {
				const data = response.notification.request.content.data;

				if (handleAppUpdate(data)) return;

				if (
					(data?.type === "day_card" || String(data?.type ?? "").startsWith("habit_reminder")) &&
					response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
				) {
					void handleHabitNotificationAction(response);
					return;
				}

				if (String(data?.type ?? "").startsWith("water_reminder") && response.actionIdentifier) {
					// Resolves false for a plain tap, which just opens the app.
					void handleWaterNotificationAction(response);
					return;
				}

				if (data?.type === "detected_transaction" && typeof data.id === "string") {
					if (response.actionIdentifier === NotificationService.DETECTED_ACTION_IGNORE) {
						void useTransactionDetectionStore.getState().dismissTransaction(data.id);
						return;
					}
					openDetectedTransaction(data.id);
					return;
				}

				// Admin push (supabase/functions/admin-actions): optional screen to open.
				if (data?.type === "admin_message") {
					if (typeof data.route === "string") router.push(data.route as any);
					return;
				}

				if (data?.type === "split_reminder") {
					router.push("/(tabs)/finance");
					return;
				}

				// Handle group invitation notification
				if (data?.type === "group_invitation") {
					// Navigate to finance module to show the group invitations
					router.push({
						pathname: "/(tabs)/finance",
						params: { showInvitations: "true" },
					});
				}
			},
		);

		return () => {
			subscription.remove();
		};
	}, [router]);

	// What shows behind a screen that hasn't drawn yet. The default is grey.
	const navigationTheme = useMemo(() => {
		const base = isDark ? DarkTheme : DefaultTheme;
		return { ...base, colors: { ...base.colors, background: theme.background } };
	}, [isDark, theme.background]);

	// Only the very first initialization takes over the screen. Every later
	// auth transition (sign in, sign out, password reset - eight places set
	// isLoading) overlays a spinner instead, because unmounting the Stack
	// throws away any navigation dispatched while it is gone.
	if (!isInitialized) {
		return (
			<View
				style={{
					flex: 1,
					justifyContent: "center",
					alignItems: "center",
					backgroundColor: isDark ? "#1a1a2e" : "#f8f9fa",
				}}
			>
				<ActivityIndicator size="large" color={theme.primary} />
			</View>
		);
	}

	const showAuthOverlay = authLoading && isSupabaseConfigured();

	return (
		<NavigationThemeProvider value={navigationTheme}>
			<RouteGuard isInitialized={isInitialized} />
			<Stack>
				<Stack.Screen name="(tabs)" options={{ headerShown: false }} />
				<Stack.Screen name="auth" options={{ headerShown: false }} />
				<Stack.Screen name="admin" options={{ headerShown: false }} />
				<Stack.Screen name="subscription" options={{ headerShown: false }} />
			</Stack>
			{showAuthOverlay && (
				<View
					style={{
						...StyleSheet.absoluteFillObject,
						justifyContent: "center",
						alignItems: "center",
						backgroundColor: isDark ? "#1a1a2e" : "#f8f9fa",
					}}
					pointerEvents="auto"
				>
					<ActivityIndicator size="large" color={theme.primary} />
				</View>
			)}
		</NavigationThemeProvider>
	);
}
