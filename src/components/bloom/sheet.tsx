// What every form that slides up shares in Bloom: how it moves (SheetModal) and how it
// looks (useSheetStyles). The older forms keep their own code and their Classic styles;
// they swap React Native's Modal for this one and pass their styles through the hook.
import { PressableScale } from "@/src/components/PressableScale";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { useIsBloom } from "@/src/context/gameStore";
import { Theme, useColors } from "@/src/context/themeContext";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";
import { labelOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { ReactNode, useEffect, useRef, useState } from "react";
import { Modal, ModalProps, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, useWindowDimensions, View } from "react-native";
import Animated, { ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { initialWindowMetrics } from "react-native-safe-area-context";

const UP = { damping: 32, stiffness: 260, mass: 1, reduceMotion: ReduceMotion.System };
const DOWN = { damping: 40, stiffness: 340, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System };
/** The strip the phone draws its own bar on. Not from the hook: inside a modal that arrives late. */
export const SHEET_FOOT = initialWindowMetrics?.insets.bottom ?? 0;

/**
 * React Native's Modal. In Bloom one that slides up does it properly: the dark fades in
 * where it is while the sheet rises, it makes room for the keyboard, leaves the way it
 * came and closes on a tap beside it. Its outer view must let that tap through
 * (`overlay` in useSheetStyles does).
 */
export function SheetModal(props: ModalProps) {
	const bloom = useIsBloom();
	if (!bloom || props.animationType !== "slide" || !props.transparent) return <Modal {...props} />;
	return <BloomSheetModal {...props} />;
}

function BloomSheetModal({ visible = true, onRequestClose, children }: ModalProps) {
	const theme = useColors();
	const { height } = useWindowDimensions();
	const keyboard = useKeyboardHeight();
	const [mounted, setMounted] = useState(visible);
	const down = useSharedValue(1);
	// What it showed last: many forms are drawn from the thing being closed, and would go blank on the way out.
	const last = useRef<ReactNode>(children);
	if (visible) last.current = children;
	if (visible && !mounted) setMounted(true);

	useEffect(() => {
		if (visible) down.value = withSpring(0, UP);
		else
			down.value = withSpring(1, DOWN, (done) => {
				if (done) runOnJS(setMounted)(false);
			});
	}, [visible, down]);
	const dark = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, down.value)) }));
	const slide = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, down.value) * height }] }));

	if (!mounted) return null;
	return (
		<Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onRequestClose}>
			<Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }, dark]} />
			<Pressable style={StyleSheet.absoluteFill} onPress={onRequestClose as any} accessibilityLabel="Close" />
			<Animated.View style={[{ flex: 1, paddingBottom: keyboard }, slide]} pointerEvents={visible ? "box-none" : "none"}>
				{last.current}
			</Animated.View>
		</Modal>
	);
}

/** Lets a long form scroll in Bloom. Classic keeps it as it was. */
export function SheetScroll({ children }: { children: ReactNode }) {
	if (!useIsBloom()) return <>{children}</>;
	return (
		<ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
			{children}
		</ScrollView>
	);
}

type Role = "overlay" | "sheet" | "header" | "title" | "label" | "field" | "fieldRow" | "chip" | "chipText" | "button" | "buttonText" | "quiet" | "quietText" | "open" | "row" | "card" | "number" | "hide";
export type SheetSpec<K> = Partial<Record<Role, K[]>>;

/** Names the older forms share. */
const USUAL: SheetSpec<string> = {
	overlay: ["modalOverlay", "sheetOverlay"],
	sheet: ["modalContent", "sheetContainer"],
	header: ["modalHeader", "sheetHeader"],
	title: ["modalTitle"],
	label: ["formLabel", "inputLabel"],
	field: ["formInput", "input"],
	button: ["submitButton"],
	buttonText: ["submitButtonText"],
};

const looks = (theme: Theme): Record<Role, object> => ({
	overlay: { flex: 1, backgroundColor: "transparent", justifyContent: "flex-end", pointerEvents: "box-none" },
	sheet: {
		backgroundColor: theme.background,
		borderTopLeftRadius: 28,
		borderTopRightRadius: 28,
		borderWidth: 0,
		paddingHorizontal: 22,
		paddingTop: 14,
		paddingBottom: 14 + SHEET_FOOT,
	},
	header: { backgroundColor: "transparent", borderBottomWidth: 0, minHeight: 44, alignItems: "center", marginBottom: 10 },
	// Grows: Android can measure this wide font a hair too narrow and drop the last word.
	title: { flexGrow: 1, flexShrink: 1, fontFamily: BLOOM_DISPLAY, fontWeight: undefined, fontSize: 23, lineHeight: 29, letterSpacing: -0.6, color: theme.text },
	label: { fontSize: 15, fontWeight: "700", color: theme.text, letterSpacing: 0, textTransform: "none", marginBottom: 6 },
	// A line to write on instead of a box.
	field: {
		backgroundColor: "transparent",
		borderWidth: 0,
		borderRadius: 0,
		borderBottomWidth: 1.5,
		borderBottomColor: theme.border,
		paddingHorizontal: 0,
		paddingVertical: 11,
		minHeight: 48,
		fontSize: 18,
		// By name: the app's own font only reaches Text by itself.
		fontFamily: "BloomSans-SemiBold",
		fontWeight: undefined,
		color: theme.text,
	},
	fieldRow: { backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, borderBottomWidth: 1.5, borderBottomColor: theme.border, paddingHorizontal: 0, minHeight: 48 },
	chip: { backgroundColor: theme.surfaceLight, borderWidth: 1.5, borderColor: "transparent", borderRadius: 22, minHeight: 44, paddingHorizontal: 16, paddingVertical: 9, alignItems: "center", justifyContent: "center" },
	chipText: { fontSize: 15, fontWeight: "600", color: theme.textSecondary },
	button: { backgroundColor: theme.primary, borderWidth: 0, borderRadius: 28, minHeight: 56, paddingVertical: 0, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", marginTop: 18, marginBottom: 6 },
	buttonText: { fontSize: 17, fontWeight: "700", color: labelOn(theme.primary) },
	quiet: { backgroundColor: "transparent", borderWidth: 0, borderRadius: 26, minHeight: 52, paddingVertical: 0, alignItems: "center", justifyContent: "center" },
	quietText: { fontSize: 16, fontWeight: "700" },
	open: { backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, paddingHorizontal: 0, shadowOpacity: 0, elevation: 0 },
	row: { backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, paddingHorizontal: 0, paddingVertical: 14, marginBottom: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border, shadowOpacity: 0, elevation: 0 },
	/** A question in the middle of the screen. */
	card: { backgroundColor: theme.background, borderWidth: 0, borderRadius: 28, padding: 22 },
	number: { fontFamily: BLOOM_DISPLAY, fontWeight: undefined, letterSpacing: -1 },
	hide: { display: "none" },
});

/**
 * The same styles, dressed for Bloom. `spec` adds names to a role, and a name given there
 * leaves the role it usually has; `extra` has the last word. Classic gets its styles back untouched.
 */
export function useSheetStyles<T extends object>(styles: T, theme: Theme, spec: SheetSpec<keyof T> = {}, extra: Partial<Record<keyof T, object>> = {}): T {
	if (!useIsBloom()) return styles;
	const out: any = { ...styles };
	const all = looks(theme);
	const named = new Set(Object.values(spec).flat() as string[]);
	for (const role of Object.keys(all) as Role[]) {
		const names = [...(USUAL[role] ?? []).filter((n) => !named.has(n)), ...((spec[role] as string[]) ?? [])];
		for (const n of names) if (out[n]) out[n] = { ...out[n], ...all[role] };
	}
	for (const n of Object.keys(extra)) out[n] = { ...out[n], ...(extra as any)[n] };
	return out;
}

/** The sheet itself, for forms made for Bloom. `head` may be a picture; `foot` stays put while the rest scrolls. */
export function SheetPage({ visible, onClose, head, foot, children }: { visible: boolean; onClose: () => void; head: ReactNode; foot?: ReactNode; children: ReactNode }) {
	const theme = useColors();
	return (
		<SheetModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
			<View style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents="box-none">
				<View style={{ maxHeight: "92%", backgroundColor: theme.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" }}>
					{head}
					<ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 16 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
						{children}
					</ScrollView>
					{foot && <View style={{ paddingHorizontal: 22, paddingTop: 8, paddingBottom: 10 + SHEET_FOOT }}>{foot}</View>}
				</View>
			</View>
		</SheetModal>
	);
}

export const SheetLabel = ({ children, first }: { children: ReactNode; first?: boolean }) => {
	const theme = useColors();
	return <Text style={{ fontSize: 16, fontWeight: "700", color: theme.text, marginTop: first ? 16 : 26, marginBottom: 10 }}>{children}</Text>;
};

/** A line to write on. */
export function LineField({ style, ...rest }: TextInputProps) {
	const theme = useColors();
	const [on, setOn] = useState(false);
	return (
		<TextInput
			placeholderTextColor={theme.textMuted}
			{...rest}
			onFocus={(e) => (setOn(true), rest.onFocus?.(e))}
			onBlur={(e) => (setOn(false), rest.onBlur?.(e))}
			style={[{ fontSize: 18, fontFamily: "BloomSans-SemiBold", color: theme.text, paddingHorizontal: 0, paddingVertical: 10, minHeight: 48, borderBottomWidth: 1.5, borderBottomColor: on ? theme.primary : theme.border }, style]}
		/>
	);
}

/** One of a few, in a row that wraps. */
export function Pick({ label, on, color, dot, onPress }: { label: string; on: boolean; color?: string; dot?: string; onPress: () => void }) {
	const theme = useColors();
	const fill = color ?? theme.primary;
	return (
		<PressableScale
			onPress={onPress}
			pressedScale={0.95}
			style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: on ? fill : theme.surfaceLight }}
			accessibilityRole="radio"
			accessibilityState={{ checked: on }}
			accessibilityLabel={label}
		>
			{dot && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: on ? labelOn(fill) : dot }} />}
			<Text style={{ fontSize: 15, fontWeight: on ? "700" : "600", color: on ? labelOn(fill) : theme.text }}>{label}</Text>
		</PressableScale>
	);
}

export function SheetButton({ label, color, busy, onPress }: { label: string; color?: string; busy?: boolean; onPress: () => void }) {
	const theme = useColors();
	const fill = color ?? theme.primary;
	return (
		<PressableScale onPress={onPress} disabled={busy} pressedScale={0.97} style={{ height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: fill, opacity: busy ? 0.6 : 1 }} accessibilityRole="button">
			<Text style={{ fontSize: 17, fontWeight: "700", color: labelOn(fill) }} numberOfLines={1}>
				{label}
			</Text>
		</PressableScale>
	);
}

export function SheetClose({ color, onPress }: { color: string; onPress: () => void }) {
	return (
		<Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
			<Ionicons name="close" size={25} color={color} />
		</Pressable>
	);
}
