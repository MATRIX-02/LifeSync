import { Stage3D, Stage3DRef } from "@/src/components/exercise3d/Stage3D";
import type { Theme } from "@/src/context/themeContext";
import { GROUP_OF, Heat, heatOf } from "@/src/data/exercise3d/muscles";
import type { MuscleGroup } from "@/src/types/workout";
import { readableOn } from "@/src/utils/color";
import React, { useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BodyModel, heatColor } from "./BodyModel";

const FRAME = {
	male: { center: [0, 0.93, 0], from: [0.27, 0.05, 1], height: 1.99, width: 0.9 },
	female: { center: [0, 0.875, 0], from: [0.27, 0.05, 1], height: 1.88, width: 0.9 },
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** The body you can turn with a finger. The still stands in until it has loaded. */
export function Body3D({
	sex,
	heat,
	height,
	theme,
	onPress,
}: {
	sex: "male" | "female";
	heat: Heat;
	height: number;
	theme: Theme;
	onPress: (muscle: MuscleGroup) => void;
}) {
	const stage = useRef<Stage3DRef>(null);
	const [state, setState] = useState<"loading" | "live" | "still">("loading");
	const [back, setBack] = useState(false);
	const colors = useMemo(() => {
		const out: Record<string, number[]> = {};
		for (const [name, group] of Object.entries(GROUP_OF)) {
			const value = name === "Neck" ? 0 : heatOf(heat, group);
			if (value > 0) out[name] = [...rgb(heatColor(theme, value)), 1];
		}
		return out;
	}, [heat, theme]);

	const turn = (to: boolean) => {
		setBack(to);
		stage.current?.call("face", to);
	};

	return (
		<View>
			<View style={{ height, alignItems: "center" }}>
				{state !== "live" && <BodyModel sex={sex} view={back ? "back" : "front"} heat={heat} height={height} theme={theme} onPress={onPress} />}
				{state !== "still" && (
					<Stage3D
						ref={stage}
						scene={["body", { sex, heat: colors, frame: FRAME[sex] }]}
						style={StyleSheet.absoluteFill}
						onReady={() => setState("live")}
						onFail={() => setState("still")}
						onMessage={(m) => {
							const group = m.body ? GROUP_OF[m.body] : undefined;
							if (group) onPress(group);
						}}
					/>
				)}
			</View>
			<View style={styles.sides}>
				{([false, true] as const).map((side) => {
					const on = side === back;
					return (
						<Pressable
							key={String(side)}
							onPress={() => turn(side)}
							accessibilityRole="button"
							accessibilityState={{ selected: on }}
							style={[styles.side, on && { backgroundColor: theme.primary }]}
						>
							<Text style={{ fontSize: 15, fontWeight: "600", color: on ? readableOn(theme.primary) : theme.textSecondary }}>{side ? "Back" : "Front"}</Text>
						</Pressable>
					);
				})}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	sides: { flexDirection: "row", justifyContent: "center", gap: 4, marginTop: 8 },
	side: { minWidth: 84, minHeight: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
