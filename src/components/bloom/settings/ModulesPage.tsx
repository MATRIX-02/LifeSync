import { ModuleType, useModuleStore } from "@/src/context/moduleContext";
import { Theme, useColors } from "@/src/context/themeContext";
import { springs } from "@/src/utils/motion";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, LayoutChangeEvent, PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { MyCharacterAvatar } from "../CharacterArt";
import { petalPath } from "../LotusBloom";
import { Note, Page, Toggle } from "./parts";
import { MODULES, useOnModules } from "./status";

const HEIGHT = 84;
const GAP = 76;

/** Which modules the app has, and their order: the bottom bar itself, rearranged by dragging. */
export function ModulesPage({ onBack, onModule }: { onBack: () => void; onModule: (module: ModuleType, on: boolean) => void }) {
	const order = useModuleStore((s) => s.moduleOrder);
	const reorder = useModuleStore((s) => s.reorderModules);
	const on = useOnModules();

	/** The switched-off ones keep their place in the saved order. */
	const save = (next: ModuleType[]) => {
		const left = [...next];
		reorder(order.map((m) => (on.includes(m) ? left.shift()! : m)));
	};

	return (
		<Page title="Your modules" onBack={onBack}>
			<Bar on={on} onOrder={save} />
			<Note>{on.length > 1 ? "Hold and drag to change the order. " : ""}LifeSync opens on {MODULES[on[0]].label}, the first one.</Note>
			<View style={{ marginTop: 14 }}>
				{order.map((m) => (
					<Toggle key={m} label={MODULES[m].label} hint={MODULES[m].what} icon={`${MODULES[m].icon}-outline`} value={on.includes(m)} onChange={(v) => onModule(m, v)} />
				))}
			</View>
			<Note>Switching a module off hides it. Nothing you've saved is deleted.</Note>
		</Page>
	);
}

/** A copy of WorldBar's layout: half the places, the lotus, the other half and You. */
function Bar({ on, onOrder }: { on: ModuleType[]; onOrder: (next: ModuleType[]) => void }) {
	const theme = useColors();
	const [width, setWidth] = useState(0);
	const [held, setHeld] = useState<ModuleType | null>(null);
	const calm = on.length % 2 === 0;
	const count = on.length + (calm ? 2 : 1);
	const half = count / 2;
	const item = (width - GAP - 12) / count;
	const at = (i: number) => 6 + i * item + (i >= half ? GAP : 0);

	return (
		<View style={{ marginTop: 14 }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
			<View style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
				{width > 0 && (
					<>
						<View style={[styles.lotus, { left: 6 + half * item }]} pointerEvents="none">
							<Svg width={GAP} height={62} viewBox={`0 0 ${GAP} 62`}>
								{[-54, 54, -27, 27, 0].map((turn, i) => (
									<Path key={turn} d={petalPath(12, 46)} x={GAP / 2 - 12} y={10} rotation={turn} origin="12, 46" fill={theme.primary} fillOpacity={i < 2 ? 0.4 : i < 4 ? 0.65 : 1} />
								))}
							</Svg>
						</View>
						{calm && <Fixed left={at(on.length)} width={item} label="Calm" theme={theme} icon={<Ionicons name="flower-outline" size={23} color={theme.textMuted} />} />}
						<Fixed left={at(count - 1)} width={item} label="You" theme={theme} icon={<MyCharacterAvatar size={24} />} />
						{on.map((m, i) => (
							<Drag
								key={m}
								module={m}
								left={at(i)}
								width={item}
								first={i === 0}
								held={held === m}
								theme={theme}
								onHold={(yes) => setHeld(yes ? m : null)}
								onMove={(x) => {
									let best = i;
									for (let k = 0; k < on.length; k++) if (Math.abs(at(k) - x) < Math.abs(at(best) - x)) best = k;
									if (best !== i) onOrder(moved(on, i, best));
								}}
								onStep={(by) => i + by >= 0 && i + by < on.length && onOrder(moved(on, i, i + by))}
							/>
						))}
					</>
				)}
			</View>
		</View>
	);
}

const moved = (list: ModuleType[], from: number, to: number) => {
	const next = [...list];
	next.splice(to, 0, ...next.splice(from, 1));
	return next;
};

function Fixed({ left, width, label, icon, theme }: { left: number; width: number; label: string; icon: React.ReactNode; theme: Theme }) {
	return (
		<View style={[styles.item, { left, width, opacity: 0.55 }]}>
			{icon}
			<Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
		</View>
	);
}

function Drag({
	module,
	left,
	width,
	first,
	held,
	theme,
	onHold,
	onMove,
	onStep,
}: {
	module: ModuleType;
	left: number;
	width: number;
	first: boolean;
	held: boolean;
	theme: Theme;
	onHold: (yes: boolean) => void;
	/** Where its left side is now, while it's being dragged. */
	onMove: (x: number) => void;
	onStep: (by: number) => void;
}) {
	const x = useRef(new Animated.Value(left)).current;
	const lift = useRef(new Animated.Value(0)).current;
	const start = useRef(left);
	const now = useRef({ onHold, onMove, left });
	now.current = { onHold, onMove, left };

	// Everything but the one in the hand slides to its place.
	useEffect(() => {
		if (!held) Animated.spring(x, { toValue: left, ...springs.smooth, useNativeDriver: true }).start();
	}, [held, left, x]);

	const pan = useMemo(() => {
		const drop = () => {
			now.current.onHold(false);
			Animated.spring(lift, { toValue: 0, ...springs.smooth, useNativeDriver: true }).start();
		};
		return PanResponder.create({
			onStartShouldSetPanResponder: () => true,
			onPanResponderTerminationRequest: () => false,
			onShouldBlockNativeResponder: () => true,
			onPanResponderGrant: () => {
				start.current = now.current.left;
				now.current.onHold(true);
				Animated.spring(lift, { toValue: 1, ...springs.smooth, useNativeDriver: true }).start();
			},
			onPanResponderMove: (_, g) => {
				x.setValue(start.current + g.dx);
				now.current.onMove(start.current + g.dx);
			},
			onPanResponderRelease: drop,
			onPanResponderTerminate: drop,
		});
	}, [lift, x]);

	const { label, icon } = MODULES[module];
	return (
		<Animated.View
			{...pan.panHandlers}
			style={[
				styles.item,
				{ width, zIndex: held ? 2 : 1 },
				{ transform: [{ translateX: x }, { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) }] },
			]}
			accessible
			accessibilityRole="adjustable"
			accessibilityLabel={`${label}${first ? ", opens first" : ""}`}
			accessibilityActions={[
				{ name: "decrement", label: "Move left" },
				{ name: "increment", label: "Move right" },
			]}
			onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === "increment" ? 1 : -1)}
		>
			<Ionicons name={(first ? icon : `${icon}-outline`) as any} size={24} color={first || held ? theme.primary : theme.textSecondary} />
			<Text style={[styles.label, { color: theme.text, fontWeight: first ? "700" : "500" }]}>{label}</Text>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	bar: { height: HEIGHT, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
	item: { position: "absolute", top: 0, left: 0, height: HEIGHT, alignItems: "center", justifyContent: "center", gap: 4 },
	label: { fontSize: 12.5 },
	lotus: { position: "absolute", top: 8, width: GAP, height: 62 },
});
