import { useTopInset } from "@/src/components/SafeAreaFrame";
import { WorldBar } from "@/src/components/bloom/world/WorldBar";
import { useIsBloom } from "@/src/context/gameStore";
import { useColors } from "@/src/context/themeContext";
import { Stack, Tabs } from "expo-router";
import React from "react";

const ROUTES = ["index", "workout", "finance", "profile", "two", "statistics", "habit-insights", "league", "calm"];
/** Bloom screens that draw behind the status bar and pad themselves. */
const FULL_BLEED = ["index", "workout", "finance", "profile", "calm", "two"];

export default function TabLayout() {
	return useIsBloom() ? <BloomLayout /> : <ClassicLayout />;
}

/** Bloom: the places stay alive behind one bottom bar, so switching keeps your spot. */
function BloomLayout() {
	const theme = useColors();
	const top = useTopInset();
	return (
		<Tabs
			backBehavior="history"
			tabBar={() => <WorldBar />}
			screenOptions={{ headerShown: false, animation: "fade", freezeOnBlur: true }}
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
		</Stack>
	);
}
