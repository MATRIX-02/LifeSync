import { useTopInset } from "@/src/components/SafeAreaFrame";
import { EdgeSwipe } from "@/src/components/bloom/world/EdgeSwipe";
import { WorldBar } from "@/src/components/bloom/world/WorldBar";
import { useIsBloom } from "@/src/context/gameStore";
import { useModuleStore } from "@/src/context/moduleContext";
import { useColors } from "@/src/context/themeContext";
import { Stack, Tabs, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { Easing } from "react-native";

const ROUTES = ["index", "workout", "finance", "profile", "two", "statistics", "habit-insights", "league", "calm", "read"];
/** Bloom screens that draw behind the status bar and pad themselves. */
const FULL_BLEED = ["index", "workout", "finance", "profile", "calm", "read", "two"];

export default function TabLayout() {
	return useIsBloom() ? <BloomLayout /> : <ClassicLayout />;
}

/**
 * The new place comes up over the old one, which stays as it is underneath. The stock
 * fade thins out both at once, so the page colour flashes between two dark pictures.
 */
const over = (open: boolean) => ({ current }: { current: { progress: any } }) => ({
	sceneStyle: { opacity: open ? current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }) : 1 },
});
const FADE = { animation: "timing", config: { duration: 200, easing: Easing.out(Easing.cubic) } } as const;

/** Bloom: the places stay alive behind one bottom bar, so switching keeps your spot. */
function BloomLayout() {
	const theme = useColors();
	const top = useTopInset();
	const router = useRouter();
	const enabled = useModuleStore((s) => s.enabledModules);
	// Builds the other places while nothing is happening, so the first visit is as quick as the next.
	useEffect(() => {
		const routes = [enabled.includes("finance") && "/(tabs)/finance", enabled.includes("workout") && "/(tabs)/workout", "/(tabs)/profile"].filter(Boolean);
		const timers = routes.map((route, i) => setTimeout(() => router.prefetch(route as any), 4000 + i * 1500));
		return () => timers.forEach(clearTimeout);
		// Once per start: switching a module on later just opens it the normal way.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return (
		<EdgeSwipe>
			<Tabs
				backBehavior="history"
				tabBar={() => <WorldBar />}
				screenOptions={({ route, navigation }) => {
					const state = navigation.getState();
					return {
						headerShown: false,
						animation: "fade",
						transitionSpec: FADE,
						sceneStyleInterpolator: over(state.routes[state.index]?.key === route.key),
					};
				}}
			>
				{ROUTES.map((name) => (
					<Tabs.Screen
						key={name}
						name={name}
						options={{
							sceneStyle: {
								backgroundColor: theme.background,
								paddingTop: FULL_BLEED.includes(name) ? 0 : top,
							},
						}}
					/>
				))}
			</Tabs>
		</EdgeSwipe>
	);
}

function ClassicLayout() {
	return (
		<Stack
			screenOptions={{
				headerShown: false,
				animation: "fade",
				animationDuration: 200,
			}}
		>
			<Stack.Screen name="index" />
			<Stack.Screen name="two" />
			<Stack.Screen name="workout" />
			<Stack.Screen name="finance" />
			<Stack.Screen name="profile" />
			<Stack.Screen name="statistics" />
			<Stack.Screen name="habit-insights" />
			<Stack.Screen name="league" />
			<Stack.Screen name="calm" />
			<Stack.Screen name="read" />
		</Stack>
	);
}
