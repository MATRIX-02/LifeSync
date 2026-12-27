import { useColors } from "@/src/context/themeContext";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useEffect } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { initialWindowMetrics } from "react-native-safe-area-context";

/** A page that slides over the current one. Scrolls; closes with X, back or a tap outside. */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
	const theme = useColors();
	// Not from the hook: screens are told 0 (SafeAreaFrame), and inside a modal it arrives late.
	const bottom = initialWindowMetrics?.insets.bottom ?? 0;
	const { height } = useWindowDimensions();
	const keyboard = useKeyboardHeight();
	// Moved by a transform: an entering animation keeps the first height it measures,
	// which is too short when this opens over another full-screen modal.
	const down = useSharedValue(1);
	useEffect(() => {
		down.value = visible ? withSpring(0, { damping: 32, stiffness: 260, mass: 1, reduceMotion: ReduceMotion.System }) : 1;
	}, [visible, down]);
	const slide = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * height * 0.7 }] }));
	if (!visible) return null;
	return (
		<Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
			<Animated.View entering={FadeIn.duration(180)} style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]} />
			<Pressable style={{ flex: 1, minHeight: 56 }} onPress={onClose} accessibilityLabel="Close" />
			<Animated.View
				style={[{ maxHeight: Math.round(Math.min(height * 0.9, height - keyboard - 56)), marginBottom: keyboard, backgroundColor: theme.background, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, slide]}
			>
					<View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 22, paddingRight: 12, paddingTop: 16, paddingBottom: 8 }}>
						<Text
							accessibilityRole="header"
							style={{ flex: 1, fontFamily: BLOOM_DISPLAY, fontSize: 23, lineHeight: 29, letterSpacing: -0.6, color: theme.text }}
						>
							{title}
						</Text>
						<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
							<Ionicons name="close" size={24} color={theme.textSecondary} />
						</Pressable>
					</View>
					<ScrollView
						style={{ flexGrow: 0, flexShrink: 1 }}
						contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 20 + (keyboard ? 0 : bottom) }}
						showsVerticalScrollIndicator={false}
						keyboardShouldPersistTaps="handled"
					>
						{children}
					</ScrollView>
			</Animated.View>
		</Modal>
	);
}
