import { PressableScale } from "@/src/components/PressableScale";
import { useColors } from "@/src/context/themeContext";
import { MUSCLE_GROUP_INFO } from "@/src/data/exerciseDatabase";
import { getDemo } from "@/src/data/exercise3d/library";
import { THUMBS } from "@/src/data/exercise3d/thumbs";
import type { MuscleGroup } from "@/src/types/workout";
import Ionicons from "@expo/vector-icons/Ionicons";
import { File, Paths } from "expo-file-system";
import React from "react";
import { Image, ImageSourcePropType, Platform, Text, View } from "react-native";

/** Updates leave these pictures out (scripts/ota.mjs). Android then finds them by itself; on iPhone they are read from the app. */
function thumb(id: string): ImageSourcePropType {
	const found = THUMBS[id];
	if (Platform.OS !== "ios" || !found || Image.resolveAssetSource(found)?.uri) return found;
	return { uri: new File(Paths.bundle, "assets/assets/exercise3d/thumbs", `${id}.webp`).uri };
}

/** The exercise being done, small. */
export function ExerciseThumb({ id, size = 64 }: { id: string; size?: number }) {
	const theme = useColors();
	const demo = getDemo(id);
	return demo ? (
		<Image source={thumb(demo.id)} style={{ width: size, height: size }} fadeDuration={0} accessible={false} />
	) : (
		<View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
			<Ionicons name="body-outline" size={size * 0.45} color={theme.textMuted} />
		</View>
	);
}

interface Item {
	id: string;
	name: string;
	primaryMuscles: MuscleGroup[];
	equipment?: string | string[];
	isCustom?: boolean;
}

/** One exercise in the library. */
export const ExerciseRow = React.memo(function ExerciseRow({ item, onPress }: { item: Item; onPress: (item: any) => void }) {
	const theme = useColors();
	const gear = Array.isArray(item.equipment) ? item.equipment[0] : item.equipment;
	const facts = [item.primaryMuscles.slice(0, 2).map((m) => MUSCLE_GROUP_INFO[m]?.name ?? m).join(", "), gear || "no equipment", item.isCustom && "yours"].filter(Boolean);
	return (
		<PressableScale
			onPress={() => onPress(item)}
			pressedScale={0.98}
			accessibilityRole="button"
			style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 84, paddingHorizontal: 18 }}
		>
			<ExerciseThumb id={item.id} size={76} />
			<View style={{ flex: 1 }}>
				<Text style={{ fontSize: 16, lineHeight: 21, fontWeight: "600", color: theme.text }} numberOfLines={2}>
					{item.name}
				</Text>
				<Text style={{ fontSize: 14, lineHeight: 20, color: theme.textSecondary }} numberOfLines={1}>
					{facts.join(" · ")}
				</Text>
			</View>
		</PressableScale>
	);
});
