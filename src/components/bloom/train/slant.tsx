import { labelOn } from "@/src/utils/color";
import { PressableScale } from "@/src/components/PressableScale";
import { useColors } from "@/src/context/themeContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

/** The slanted shape Fitness is built from, stretched to fill its parent. */
export function SlantBar({ color }: { color: string }) {
	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none">
			<Svg width="100%" height="100%" viewBox="0 0 320 58" preserveAspectRatio="none">
				<Path d="M20 0H312Q320 0 317.500 7L302 51Q299.500 58 292 58H8Q0 58 2.500 51L16 7Q18 0 20 0Z" fill={color} />
			</Svg>
		</View>
	);
}

/** Android draws no skew, so the slant is a path. `thin` drops the rounding, for tiny ones. */
export function Slant({ width, height, color, thin = false }: { width: number; height: number; color: string; thin?: boolean }) {
	const lean = height * 0.32;
	const r = thin ? 0.5 : 2;
	return (
		<Svg width={width} height={height}>
			<Path d={`M${lean + r} ${r}H${width - r}L${width - lean - r} ${height - r}H${r}Z`} fill={color} stroke={color} strokeWidth={r * 2} strokeLinejoin="round" />
		</Svg>
	);
}

/** The one big button of a page. */
export function Slanted({ label, icon, color, onPress }: { label: string; icon?: string; color?: string; onPress: () => void }) {
	const theme = useColors();
	const fill = color ?? theme.primary;
	return (
		<PressableScale onPress={onPress} pressedScale={0.97} accessibilityRole="button" style={{ height: 58, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 34 }}>
			<SlantBar color={fill} />
			{icon && <Ionicons name={icon as any} size={21} color={labelOn(fill)} />}
			<Text style={{ fontSize: 18, fontWeight: "800", color: labelOn(fill) }} numberOfLines={1}>
				{label}
			</Text>
		</PressableScale>
	);
}
