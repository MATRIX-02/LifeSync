import { useColors } from "@/src/context/themeContext";
import { goLevelUp, hasLevelUp } from "@/src/utils/back";
import { labelOn } from "@/src/utils/color";
import { tick } from "@/src/utils/haptic";
import { springs } from "@/src/utils/motion";
import { usePathname, useRouter } from "expo-router";
import React, { MutableRefObject, ReactNode, useMemo, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { TABS } from "./WorldBar";

const EDGE = 24;
/** Let go past this and it goes back. */
const FAR = 64;
const SIZE = 46;

/** Knows the page without redrawing the pages: only this small part follows it. */
function Where({ path }: { path: MutableRefObject<string> }) {
	path.current = usePathname();
	return null;
}

/** iPhone: a swipe from the left edge goes back, the way Android's own gesture does. */
export function EdgeSwipe({ children }: { children: ReactNode }) {
	return Platform.OS === "ios" ? <Swipe>{children}</Swipe> : <>{children}</>;
}

function Swipe({ children }: { children: ReactNode }) {
	const theme = useColors();
	const router = useRouter();
	const path = useRef("/");
	const pull = useSharedValue(0);
	const y = useSharedValue(0);
	const able = useSharedValue(false);
	const armed = useSharedValue(false);

	const gesture = useMemo(() => {
		// The places on the bar are home: from there only a level inside one can close.
		const check = () => (able.value = hasLevelUp() || !TABS.includes(path.current));
		const back = () => {
			if (goLevelUp() || TABS.includes(path.current)) return;
			// Opened straight from a link: there is nothing behind it but home.
			if (router.canGoBack()) router.back();
			else router.navigate("/(tabs)" as any);
		};
		return Gesture.Pan()
			.hitSlop({ left: 0, width: EDGE })
			.activeOffsetX(10)
			.failOffsetY([-16, 16])
			.onBegin((e) => {
				y.value = e.absoluteY;
				armed.value = false;
				runOnJS(check)();
			})
			.onUpdate((e) => {
				if (!able.value) return;
				pull.value = Math.max(0, e.translationX);
				const far = pull.value > FAR;
				if (far !== armed.value) {
					armed.value = far;
					if (far) runOnJS(tick)(12);
				}
			})
			.onEnd((e) => {
				if (able.value && (e.translationX > FAR || (e.translationX > 24 && e.velocityX > 700))) runOnJS(back)();
			})
			.onFinalize(() => {
				pull.value = withSpring(0, springs.smooth);
			});
	}, [able, armed, pull, router, y]);

	const arrow = useAnimatedStyle(() => {
		const t = Math.min(1, pull.value / FAR);
		return { opacity: t, transform: [{ translateY: y.value - SIZE / 2 }, { translateX: interpolate(t, [0, 1], [-SIZE, 12]) }, { scale: armed.value ? 1.12 : 0.86 + 0.14 * t }] };
	});

	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<GestureDetector gesture={gesture}>
				<View style={{ flex: 1 }}>
					{children}
					<Where path={path} />
					<Animated.View style={[styles.arrow, { backgroundColor: theme.primary }, arrow]} pointerEvents="none">
						<Svg width={24} height={24} viewBox="0 0 28 28">
							<Path d="M17.5 5.5L9 14L17.5 22.5" stroke={labelOn(theme.primary)} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
						</Svg>
					</Animated.View>
				</View>
			</GestureDetector>
		</GestureHandlerRootView>
	);
}

const styles = StyleSheet.create({
	arrow: { position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center" },
});
