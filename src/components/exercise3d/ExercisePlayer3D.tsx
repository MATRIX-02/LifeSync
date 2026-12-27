import type { Theme } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import type { Demo } from "@/src/data/exercise3d/library";
import { readableOn } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Stage3D, Stage3DRef } from "./Stage3D";

/** The exercise done by a 3D body: turn it, slow it down, light up a muscle, see a mistake next to the right way. */
export function ExercisePlayer3D({ demo, theme, onFail }: { demo: Demo; theme: Theme; onFail: () => void }) {
	const gender = useWorkoutStore((s) => s.fitnessProfile?.gender);
	const stage = useRef<Stage3DRef>(null);
	const [sex, setSex] = useState<"male" | "female">(gender === "female" ? "female" : "male");
	const [ready, setReady] = useState(false);
	const [slow, setSlow] = useState(false);
	const [playing, setPlaying] = useState(true);
	/** 0 is all of them. */
	const [muscle, setMuscle] = useState(0);
	const [mistake, setMistake] = useState<{ i: number; wrong: boolean } | null>(null);

	useEffect(() => {
		setReady(false);
		setPlaying(true);
		setMuscle(0);
		setMistake(null);
	}, [demo.id, sex]);
	const loaded = () => {
		setReady(true);
		if (slow) stage.current?.call("speed", 0.4);
	};

	const pickMuscle = (i: number) => {
		const next = i === muscle ? 0 : i;
		setMuscle(next);
		if (mistake) {
			setMistake(null);
			stage.current?.call("compare", null, false);
		}
		stage.current?.call("select", next);
	};
	const pickMistake = (next: { i: number; wrong: boolean } | null) => {
		setMistake(next);
		setMuscle(0);
		stage.current?.call("select", 0);
		stage.current?.call("compare", next ? next.i : null, !!next?.wrong);
	};

	const chip = (on: boolean, color = theme.primary) => [styles.chip, { backgroundColor: on ? color : theme.surface }];
	const chipText = (on: boolean, color = theme.primary) => [styles.chipText, { color: on ? readableOn(color) : theme.text }];

	return (
		<View>
			<View style={styles.stage}>
				<Stage3D
					ref={stage}
					scene={[
						"show",
						{
							id: demo.id,
							sex,
							shares: demo.muscles.map((m) => m.share),
							accent: theme.mode === "dark" ? theme.primary : theme.error,
							mistakes: demo.mistakes,
						},
					]}
					style={StyleSheet.absoluteFill}
					onReady={loaded}
					onFail={onFail}
					onMessage={(m) => m.muscle !== undefined && pickMuscle(m.muscle)}
				/>
				{!ready && (
					<View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
						<ActivityIndicator color={theme.primary} />
					</View>
				)}
				{mistake && (
					<View style={[styles.verdict, { backgroundColor: mistake.wrong ? theme.error : theme.success }]} pointerEvents="none">
						<Ionicons name={mistake.wrong ? "close" : "checkmark"} size={16} color={readableOn(mistake.wrong ? theme.error : theme.success)} />
						<Text style={{ fontSize: 14, fontWeight: "700", color: readableOn(mistake.wrong ? theme.error : theme.success) }}>{mistake.wrong ? "Mistake" : "Right way"}</Text>
					</View>
				)}
			</View>

			<View style={styles.controls}>
				<Pressable
					style={chip(false)}
					onPress={() => {
						stage.current?.call(playing ? "pause" : "play");
						setPlaying(!playing);
					}}
					accessibilityRole="button"
					accessibilityLabel={playing ? "Pause" : "Play"}
				>
					<Ionicons name={playing ? "pause" : "play"} size={18} color={theme.text} />
				</Pressable>
				<Pressable
					style={chip(slow)}
					onPress={() => {
						stage.current?.call("speed", slow ? 1 : 0.4);
						setSlow(!slow);
					}}
					accessibilityRole="button"
					accessibilityState={{ selected: slow }}
				>
					<Text style={chipText(slow)}>Slow</Text>
				</Pressable>
				<View style={{ flex: 1 }} />
				{(["male", "female"] as const).map((s) => (
					<Pressable key={s} style={chip(s === sex)} onPress={() => setSex(s)} accessibilityRole="button" accessibilityState={{ selected: s === sex }} accessibilityLabel={s === "male" ? "Male body" : "Female body"}>
						<Ionicons name={s} size={18} color={s === sex ? readableOn(theme.primary) : theme.text} />
					</Pressable>
				))}
			</View>

			<Text style={[styles.label, { color: theme.text }]}>Muscles</Text>
			<View style={styles.wrap}>
				{demo.muscles.map((m, i) => (
					<Pressable key={m.name} style={chip(muscle === i + 1)} onPress={() => pickMuscle(i + 1)} accessibilityRole="button" accessibilityState={{ selected: muscle === i + 1 }} accessibilityHint="Shows only this muscle">
						<View style={[styles.dose, { backgroundColor: muscle === i + 1 ? readableOn(theme.primary) : theme.primary, opacity: 0.25 + 0.75 * m.share }]} />
						<Text style={chipText(muscle === i + 1)}>{m.name}</Text>
					</Pressable>
				))}
			</View>

			{demo.mistakes.length > 0 && (
				<>
					<Text style={[styles.label, { color: theme.text }]}>Common mistakes</Text>
					{demo.mistakes.map((m, i) => {
						const on = mistake?.i === i;
						return (
							<Pressable
								key={m.id}
								onPress={() => pickMistake(on ? null : { i, wrong: true })}
								style={styles.mistake}
								accessibilityRole="button"
								accessibilityState={{ selected: on }}
								accessibilityHint="Shows the mistake on the body"
							>
								<Ionicons name={on ? "eye" : "eye-outline"} size={20} color={on ? theme.error : theme.textSecondary} />
								<Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: on ? "600" : "400", color: theme.text }}>{m.label}</Text>
								{on && (
									<Pressable onPress={() => pickMistake({ i, wrong: !mistake.wrong })} hitSlop={10} accessibilityRole="button" style={chip(true, mistake.wrong ? theme.success : theme.error)}>
										<Text style={chipText(true, mistake.wrong ? theme.success : theme.error)}>{mistake.wrong ? "Fix it" : "Mistake"}</Text>
									</Pressable>
								)}
							</Pressable>
						);
					})}
				</>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	stage: { height: 340, overflow: "hidden" },
	center: { alignItems: "center", justifyContent: "center" },
	verdict: { position: "absolute", top: 6, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 16, paddingHorizontal: 12, height: 32 },
	controls: { flexDirection: "row", gap: 8, marginTop: 8 },
	label: { fontSize: 16, fontWeight: "700", marginTop: 22, marginBottom: 10 },
	wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, minHeight: 40, minWidth: 44, paddingHorizontal: 13, borderRadius: 20 },
	chipText: { fontSize: 14, fontWeight: "600" },
	dose: { width: 9, height: 9, borderRadius: 5 },
	mistake: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
});
