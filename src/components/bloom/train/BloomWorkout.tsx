import { Alert } from "@/src/components/CustomAlert";
import { PressableScale } from "@/src/components/PressableScale";
import { Stage3D } from "@/src/components/exercise3d/Stage3D";
import SetFieldInput from "@/src/components/workout/SetFieldInput";
import { BLOOM_DISPLAY } from "@/src/constants/bloomFonts";
import { SCENES } from "@/src/constants/scenes";
import { react } from "@/src/context/reactionStore";
import { useColors } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import type { WorkoutExercise, WorkoutSession, WorkoutSet } from "@/src/context/workoutStoreDB/types";
import { getDemo } from "@/src/data/exercise3d/library";
import { getExerciseById, MUSCLE_GROUP_INFO } from "@/src/data/exerciseDatabase";
import { formatDuration, getExerciseTracking, SetField, TRACKING_FIELDS } from "@/src/data/exerciseTracking";
import type { Exercise, MuscleGroup } from "@/src/types/workout";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";
import { inkOn, mix } from "@/src/utils/color";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { MutableRefObject, useEffect, useRef, useState } from "react";
import { Image, Keyboard, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, LinearTransition, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { initialWindowMetrics } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { BodyModel, Heat } from "../body/BodyModel";
import { MyCharacterAvatar } from "../CharacterArt";
import { Doors } from "../open";
import { Sheet } from "../world/Sheet";
import { ExercisePicker } from "./ExercisePicker";
import { ExerciseThumb } from "./ExerciseRow";
import { Slant, SlantBar, Slanted } from "./slant";

/** What one press of − or + changes. */
const STEP: Record<SetField, number> = { weight: 2.5, reps: 1, duration: 5, distance: 0.5 };
const TYPES = [
	["normal", "Normal"],
	["warmup", "Warm-up"],
	["dropset", "Drop"],
	["superset", "Superset"],
] as const;
export type SetType = (typeof TYPES)[number][0];
const typeOf = (s: WorkoutSet): SetType => (s.isWarmup ? "warmup" : s.isDropset ? "dropset" : s.isSuperset ? "superset" : "normal");

/** Muscles you only see from behind. */
const BEHIND = new Set<string>(["back", "lats", "lower_back", "traps", "triceps", "glutes", "hamstrings", "calves"]);
const RESTS = [30, 60, 90, 120];
const MOOD = ["Awful", "Rough", "Okay", "Good", "On fire"];
const ENERGY = ["Empty", "Low", "Steady", "High", "Buzzing"];

interface Props {
	session: WorkoutSession;
	elapsed: string;
	/** Seconds left, or null when not resting. */
	rest: number | null;
	onRest: (seconds: number) => void;
	onSkipRest: () => void;
	/** The set being timed. */
	clock: { exerciseId: string; setId: string; text: string; over: boolean } | null;
	onClock: (exerciseId: string, set: WorkoutSet, timeOnly: boolean) => void;
	onUpdate: (exerciseId: string, setId: string, field: SetField, value: number) => void;
	onType: (exerciseId: string, setId: string, type: SetType) => void;
	onCheck: (exerciseId: string, setId: string, done: boolean) => void;
	onAddSet: (exerciseId: string) => void;
	onRemoveSet: (exerciseId: string, setId: string) => void;
	onMove: (from: number, to: number) => void;
	onRemove: (exerciseId: string) => void;
	onAdd: (exercise: Exercise) => void;
	onCreate: (name: string, muscles: MuscleGroup[]) => void;
	onInfo: (exercise: Exercise) => void;
	totals: { sets: number; volume: number; distance: number; duration: number };
	onFinish: (notes: string, mood: number, energy: number) => void;
	onLeave: () => void;
	/** Filled with what Android's back button should do here. */
	backRef?: MutableRefObject<(() => void) | null>;
}

/** The hall again, with one exercise on the floor and one button for whatever comes next. */
export function BloomWorkout(p: Props) {
	const theme = useColors();
	const { height } = useWindowDimensions();
	const inset = initialWindowMetrics?.insets;
	const top = inset?.top ?? 0;
	const bottom = inset?.bottom ?? 0;
	const { exercises } = p.session;

	const [picked, setPicked] = useState<string | null>(null);
	/** A set opened by hand; otherwise the first one left. */
	const [openSet, setOpenSet] = useState<string | null>(null);
	const [sheet, setSheet] = useState<"exercise" | "finish" | "leave" | null>(null);
	const [adding, setAdding] = useState(false);
	const keyboard = useKeyboardHeight();
	// Not while a sheet has the keyboard: the page behind it should hold still.
	const typing = keyboard > 0 && !sheet && !adding;
	// Back closes the keyboard but leaves the number selected.
	useEffect(() => {
		if (!keyboard) Keyboard.dismiss();
	}, [keyboard]);

	useEffect(() => {
		if (!p.backRef) return;
		const ref = p.backRef;
		ref.current = () => setSheet((s) => (s ? null : "leave"));
		return () => {
			ref.current = null;
		};
	}, [p.backRef]);

	// A new exercise takes the floor.
	const count = useRef(exercises.length);
	useEffect(() => {
		if (exercises.length > count.current) setPicked(exercises[exercises.length - 1].id);
		count.current = exercises.length;
	}, [exercises]);

	const left = (e: WorkoutExercise) => e.sets.some((s) => !s.completed);
	const now = exercises.find((e) => e.id === picked) ?? exercises.find(left) ?? exercises[0];
	const index = now ? exercises.indexOf(now) : -1;
	const current = now && (now.sets.find((s) => s.id === openSet) ?? now.sets.find((s) => !s.completed));
	const after = exercises.slice(index + 1).find(left) ?? exercises.find((e) => e !== now && left(e));
	const stage = typing ? top + 74 : top + Math.round(Math.min(330, height * 0.35));

	const goTo = (id: string) => {
		setPicked(id);
		setOpenSet(null);
	};
	const check = (e: WorkoutExercise, s: WorkoutSet, done: boolean) => {
		Keyboard.dismiss();
		setOpenSet(null);
		p.onCheck(e.id, s.id, done);
		if (done === s.completed) return;
		// The last set of the exercise gets the big one.
		react(!done ? "calm" : e.sets.every((x) => x === s || x.completed) ? "joy" : "happy");
	};

	return (
		<View style={{ flex: 1, paddingBottom: typing ? keyboard : 0, backgroundColor: theme.background }}>
			<StatusBar barStyle="light-content" />
			<Stage height={stage} top={top} name={p.session.name} elapsed={p.elapsed} exercise={now} small={typing} onInfo={p.onInfo} onLeave={() => setSheet("leave")} onFinish={() => setSheet("finish")} />

			{!now ? (
				<View style={styles.empty}>
					<Text style={[styles.name, { color: theme.text }]}>What&apos;s first?</Text>
					<Text style={[styles.meta, { color: theme.textSecondary, marginTop: 4 }]}>Pick an exercise and it takes the floor. The clock is already running.</Text>
				</View>
			) : (
				<>
					{!typing && <Lineup exercises={exercises} now={now.id} onPick={goTo} onAdd={() => setAdding(true)} />}
					<ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
						<View style={styles.title}>
							<View style={{ flex: 1 }}>
								<Text style={[styles.name, { color: theme.text }]} accessibilityRole="header" numberOfLines={2}>
									{now.exerciseName}
								</Text>
								<LastTime exercise={now} sessionId={p.session.id} />
							</View>
							<Pressable onPress={() => (setPicked(now.id), setSheet("exercise"))} hitSlop={8} style={styles.more} accessibilityRole="button" accessibilityLabel={`More for ${now.exerciseName}`}>
								<Ionicons name="ellipsis-horizontal" size={24} color={theme.textSecondary} />
							</Pressable>
						</View>

						{now.sets.map((set, i) =>
							set === current ? (
								<OpenSet key={set.id} p={p} exercise={now} set={set} number={i + 1} onDone={(done) => check(now, set, done)} />
							) : (
								<SetLine key={set.id} exercise={now} set={set} number={i + 1} onOpen={() => setOpenSet(set.id)} onCheck={() => check(now, set, !set.completed)} />
							),
						)}
						<Pressable onPress={() => p.onAddSet(now.id)} style={styles.addSet} accessibilityRole="button">
							<Ionicons name="add" size={21} color={theme.primary} />
							<Text style={{ fontSize: 16, fontWeight: "600", color: theme.primary }}>Add a set</Text>
						</Pressable>
					</ScrollView>
				</>
			)}

			{!typing && (
				<View style={[styles.foot, { paddingBottom: bottom + 14, backgroundColor: theme.background }]}>
					{p.rest !== null ? (
						<Rest left={p.rest} next={current && now ? `Next: set ${now.sets.indexOf(current) + 1}, ${describe(now, current)}` : after ? `Next: ${after.exerciseName}` : "That was the last set"} onSet={p.onRest} onSkip={p.onSkipRest} />
					) : (
						<Next p={p} now={now} current={current} after={after} onAdd={() => setAdding(true)} onGo={goTo} onDone={() => now && current && check(now, current, true)} onFinish={() => setSheet("finish")} />
					)}
				</View>
			)}

			<ExercisePicker visible={adding} onClose={() => setAdding(false)} onInfo={p.onInfo} onPick={(e) => (setAdding(false), p.onAdd(e))} onCreate={(name, muscles) => (setAdding(false), p.onCreate(name, muscles))} />

			<Sheet visible={sheet === "exercise" && !!now} title={now?.exerciseName ?? ""} onClose={() => setSheet(null)}>
				{now && (
					<Doors
						inset={0}
						items={[
							...(getExerciseById(now.exerciseId) ? [{ label: "How to do it", hint: getDemo(now.exerciseId) ? "The move in 3D, muscles and mistakes" : "Steps, tips and muscles", icon: "body-outline", onPress: () => (setSheet(null), p.onInfo(getExerciseById(now.exerciseId)!)) }] : []),
							...(index > 0 ? [{ label: "Do it sooner", hint: `Before ${exercises[index - 1].exerciseName}`, icon: "arrow-back-outline", onPress: () => p.onMove(index, index - 1) }] : []),
							...(index < exercises.length - 1 ? [{ label: "Do it later", hint: `After ${exercises[index + 1].exerciseName}`, icon: "arrow-forward-outline", onPress: () => p.onMove(index, index + 1) }] : []),
							{
								label: "Take it out",
								hint: "Only from this workout",
								icon: "trash-outline",
								onPress: () => {
									setSheet(null);
									Alert.alert("Take it out?", `${now.exerciseName} and its sets leave this workout.`, [
										{ text: "Keep it", style: "cancel" },
										{ text: "Take it out", style: "destructive", onPress: () => p.onRemove(now.id) },
									]);
								},
							},
						]}
					/>
				)}
			</Sheet>

			<Sheet visible={sheet === "leave"} title="Leave this workout?" onClose={() => setSheet(null)}>
				<Text style={[styles.meta, { fontSize: 16, lineHeight: 23, marginBottom: 22, color: theme.textSecondary }]}>
					{p.totals.sets ? `The ${p.totals.sets} ${p.totals.sets === 1 ? "set" : "sets"} you've done won't be saved. To keep them, finish instead.` : "Nothing has been done yet, so there's nothing to lose."}
				</Text>
				<Slanted label="Keep going" onPress={() => setSheet(null)} />
				<Pressable onPress={p.onLeave} style={styles.plain} accessibilityRole="button">
					<Text style={{ fontSize: 16, fontWeight: "600", color: theme.error }}>Leave without saving</Text>
				</Pressable>
			</Sheet>

			<Finish visible={sheet === "finish"} p={p} open={exercises.reduce((n, e) => n + e.sets.filter((s) => !s.completed).length, 0)} onClose={() => setSheet(null)} />
		</View>
	);
}

// ---------- The floor ----------

function Stage({ height, top, name, elapsed, exercise, small, onInfo, onLeave, onFinish }: { height: number; top: number; name: string; elapsed: string; exercise?: WorkoutExercise; small: boolean; onInfo: (e: Exercise) => void; onLeave: () => void; onFinish: () => void }) {
	const theme = useColors();
	const { width } = useWindowDimensions();
	const gender = useWorkoutStore((s) => s.fitnessProfile?.gender);
	const sex = gender === "female" ? "female" : "male";
	const [failed, setFailed] = useState(false);
	const demo = exercise && !failed ? getDemo(exercise.exerciseId) : undefined;
	const info = exercise && getExerciseById(exercise.exerciseId);
	const heat: Heat = Object.fromEntries((exercise?.targetMuscles ?? []).map((m) => [m, 100]));
	const floor = height - top - 66;

	return (
		<View style={{ height, overflow: "hidden", backgroundColor: "#0B1026" }}>
			<Image source={SCENES.hall} style={{ position: "absolute", width, height: Math.max(height, width) }} resizeMode="cover" fadeDuration={0} />
			<Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
				<Defs>
					<LinearGradient id="hallTop" x1="0" y1="0" x2="0" y2="1">
						<Stop offset={0} stopColor="#070B1C" stopOpacity={0.94} />
						<Stop offset={0.55} stopColor="#070B1C" stopOpacity={0.66} />
						<Stop offset={1} stopColor="#070B1C" stopOpacity={0.4} />
					</LinearGradient>
				</Defs>
				<Rect width={width} height={height} fill="url(#hallTop)" />
			</Svg>

			{!small && (
				<Pressable
					disabled={!info}
					onPress={() => info && onInfo(info)}
					style={{ position: "absolute", left: 0, right: 0, bottom: 12, height: floor, alignItems: "center" }}
					accessibilityRole="button"
					accessibilityLabel={exercise ? `How to do ${exercise.exerciseName}` : undefined}
				>
					<View style={{ width, height: floor }} pointerEvents="none">
						{demo ? (
							<Stage3D scene={["show", { id: demo.id, sex, shares: demo.muscles.map((m) => m.share), accent: "#FF6B4A", mistakes: [] }]} style={StyleSheet.absoluteFill} onFail={() => setFailed(true)} />
						) : (
							<View style={{ alignItems: "center" }}>
								<BodyModel sex={sex} view={BEHIND.has(exercise?.targetMuscles[0] ?? "") ? "back" : "front"} heat={heat} height={floor} theme={theme} />
							</View>
						)}
					</View>
				</Pressable>
			)}

			<Svg width={width} height={44} style={{ position: "absolute", bottom: -1 }} pointerEvents="none">
				<Path d={`M0 44V30L${width} 0V44Z`} fill={theme.background} opacity={0.45} />
				<Path d={`M0 44V42L${width} 14V44Z`} fill={theme.background} />
			</Svg>

			<View style={[styles.bar, { top: top + 6 }]}>
				<Pressable onPress={onLeave} style={styles.close} accessibilityRole="button" accessibilityLabel="Leave the workout">
					<Ionicons name="close" size={27} color="#FFFFFF" />
				</Pressable>
				<View style={{ marginRight: 12 }}>
					<MyCharacterAvatar size={46} />
				</View>
				<View style={{ flex: 1 }}>
					<Text style={styles.time} accessibilityLabel={`${elapsed} so far`}>
						{elapsed}
					</Text>
					<Text style={styles.session} numberOfLines={1}>
						{name}
					</Text>
				</View>
				<Pressable onPress={onFinish} style={styles.finish} accessibilityRole="button">
					<Text style={{ fontSize: 17, fontWeight: "700", color: "#FFFFFF" }}>Finish</Text>
				</Pressable>
			</View>
		</View>
	);
}

/** Everyone waiting their turn, each with a slash per set. */
function Lineup({ exercises, now, onPick, onAdd }: { exercises: WorkoutExercise[]; now: string; onPick: (id: string) => void; onAdd: () => void }) {
	const theme = useColors();
	const list = useRef<ScrollView>(null);
	const at = exercises.findIndex((e) => e.id === now);
	useEffect(() => list.current?.scrollTo({ x: Math.max(0, at * 74 - 120), animated: true }), [at]);
	return (
		<ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, gap: 10 }}>
			{exercises.map((e) => {
				const on = e.id === now;
				const done = e.sets.filter((s) => s.completed).length;
				return (
					<Pressable key={e.id} onPress={() => onPick(e.id)} style={{ width: 64, alignItems: "center" }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${e.exerciseName}, ${done} of ${e.sets.length} sets`}>
						<View style={{ opacity: on ? 1 : 0.5 }}>
							<ExerciseThumb id={e.exerciseId} size={56} />
						</View>
						<View style={{ flexDirection: "row", height: 12, marginTop: 2 }}>
							{e.sets.slice(0, 6).map((s) => (
								<Slant key={s.id} width={12} height={12} color={s.completed ? theme.warning : on ? theme.textMuted : theme.surfaceLight} thin />
							))}
						</View>
					</Pressable>
				);
			})}
			<Pressable onPress={onAdd} style={{ width: 64, height: 58, alignItems: "center", justifyContent: "center" }} accessibilityRole="button" accessibilityLabel="Add an exercise">
				<Ionicons name="add" size={28} color={theme.primary} />
			</Pressable>
		</ScrollView>
	);
}

/** What you did here last time, or the muscles if there was none. */
function LastTime({ exercise, sessionId }: { exercise: WorkoutExercise; sessionId: string }) {
	const theme = useColors();
	const sessions = useWorkoutStore((s) => s.workoutSessions);
	const before = React.useMemo(
		() =>
			sessions
				.filter((s) => s.id !== sessionId)
				.sort((a, b) => +new Date(b.date) - +new Date(a.date))
				.flatMap((s) => s.exercises.filter((e) => e.exerciseId === exercise.exerciseId && e.sets.some((x) => x.completed)))[0],
		[sessions, sessionId, exercise.exerciseId],
	);
	const best = before?.sets.filter((s) => s.completed && !s.isWarmup).sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0];
	return (
		<Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={1}>
			{best ? `Last time: ${describe(before, best)}` : exercise.targetMuscles.slice(0, 3).map((m) => MUSCLE_GROUP_INFO[m]?.name ?? m).join(", ")}
		</Text>
	);
}

// ---------- Sets ----------

const useUnit = () => useWorkoutStore((s) => s.fitnessProfile?.weightUnit) || "kg";
const plain = (n?: number) => String(+(n ?? 0).toFixed(2));

/** "60 kg × 10", "0:30", "5 km in 25:00". */
function describe(exercise: WorkoutExercise, s: WorkoutSet): string {
	const unit = useWorkoutStore.getState().fitnessProfile?.weightUnit || "kg";
	const tracking = getExerciseTracking(exercise);
	if (tracking === "time") return formatDuration(s.duration);
	if (tracking === "distance_time") return `${plain(s.distance)} km in ${formatDuration(s.duration)}`;
	if (tracking === "reps" || !s.weight) return `${s.reps ?? 0} reps`;
	return `${plain(s.weight)} ${unit} × ${s.reps ?? 0}`;
}

/** A set that's done or still waiting: one line. */
function SetLine({ exercise, set, number, onOpen, onCheck }: { exercise: WorkoutExercise; set: WorkoutSet; number: number; onOpen: () => void; onCheck: () => void }) {
	const theme = useColors();
	const type = typeOf(set);
	return (
		<Animated.View layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)} style={styles.line}>
			<Pressable onPress={onOpen} style={styles.lineText} accessibilityRole="button" accessibilityHint="Opens this set to change it">
				<Text style={[styles.number, { color: theme.textMuted }]}>{number}</Text>
				<Text style={[styles.value, { color: set.completed ? theme.textSecondary : theme.text }]}>{describe(exercise, set)}</Text>
				{type !== "normal" && <Text style={[styles.meta, { color: theme.textSecondary }]}>{TYPES.find(([k]) => k === type)![1]}</Text>}
			</Pressable>
			<Tick on={set.completed} label={`Set ${number}`} onPress={onCheck} />
		</Animated.View>
	);
}

function Tick({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
	const theme = useColors();
	return (
		<PressableScale onPress={onPress} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} style={styles.tick}>
			<View style={StyleSheet.absoluteFill}>
				<Slant width={50} height={40} color={on ? theme.warning : theme.surfaceLight} />
			</View>
			<Ionicons name="checkmark-sharp" size={21} color={on ? inkOn(theme.warning) : theme.textMuted} />
		</PressableScale>
	);
}

/** The set you're on: numbers big enough to hit with shaky hands. */
function OpenSet({ p, exercise, set, number, onDone }: { p: Props; exercise: WorkoutExercise; set: WorkoutSet; number: number; onDone: (done: boolean) => void }) {
	const theme = useColors();
	const unit = useUnit();
	const tracking = getExerciseTracking(exercise);
	const fields = TRACKING_FIELDS[tracking];
	const type = typeOf(set);
	const running = p.clock?.exerciseId === exercise.id && p.clock.setId === set.id;
	const label: Record<SetField, string> = { weight: unit, reps: "reps", duration: "time", distance: "km" };

	return (
		<Animated.View entering={FadeIn.duration(200)} layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)} style={styles.open}>
			<View style={styles.openHead}>
				<Text style={{ flex: 1, fontSize: 16, fontWeight: "700", color: theme.text }}>
					Set {number} <Text style={{ fontWeight: "500", color: theme.textSecondary }}>of {exercise.sets.length}</Text>
				</Text>
				{set.completed && <Tick on label={`Set ${number}`} onPress={() => onDone(false)} />}
			</View>

			<View style={{ flexDirection: "row", gap: 28 }}>
				{fields.map((f) => {
					const step = f === "duration" && tracking === "distance_time" ? 30 : STEP[f];
					const change = (by: number) => p.onUpdate(exercise.id, set.id, f, Math.max(0, +((set[f] ?? 0) + by).toFixed(2)));
					const timing = f === "duration" && running;
					const number = timing ? (
						<Text style={[styles.big, { color: p.clock!.over ? theme.success : theme.primary }]}>{p.clock!.text}</Text>
					) : (
						<SetFieldInput field={f} value={set[f]} onChange={(v) => p.onUpdate(exercise.id, set.id, f, v)} style={[styles.big, { color: theme.text }]} placeholderTextColor={theme.textMuted} />
					);
					const name = <Text style={[styles.meta, { textAlign: "center", color: theme.textSecondary }]}>{label[f]}</Text>;
					const less = !timing && <Step icon="remove" label={`Less ${label[f]}`} onPress={() => change(-step)} />;
					const more = !timing && <Step icon="add" label={`More ${label[f]}`} onPress={() => change(step)} />;
					// Two numbers don't leave room for buttons beside "102.5" on a small phone.
					return fields.length > 1 ? (
						<View key={f} style={{ flex: 1 }}>
							<View style={styles.across}>{number}</View>
							<View style={styles.across}>
								{less}
								<View style={{ flex: 1 }}>{name}</View>
								{more}
							</View>
						</View>
					) : (
						<View key={f} style={{ flex: 1 }}>
							<View style={styles.across}>
								{less}
								{number}
								{more}
							</View>
							{name}
						</View>
					);
				})}
			</View>

			<View style={styles.types}>
				{TYPES.map(([key, name]) => (
					<Pressable key={key} onPress={() => p.onType(exercise.id, set.id, key)} style={styles.type} accessibilityRole="radio" accessibilityState={{ checked: key === type }}>
						<Text style={{ fontSize: 15, fontWeight: key === type ? "700" : "500", color: key === type ? theme.text : theme.textSecondary }}>{name}</Text>
						<View style={{ height: 3, borderRadius: 2, marginTop: 3, backgroundColor: key === type ? theme.primary : "transparent" }} />
					</Pressable>
				))}
				<View style={{ flex: 1 }} />
				{exercise.sets.length > 1 && (
					<Pressable onPress={() => p.onRemoveSet(exercise.id, set.id)} style={[styles.type, { paddingRight: 4 }]} accessibilityRole="button" accessibilityLabel={`Remove set ${number}`}>
						<Ionicons name="trash-outline" size={19} color={theme.textSecondary} />
					</Pressable>
				)}
			</View>
		</Animated.View>
	);
}

function Step({ icon, label, onPress }: { icon: "add" | "remove"; label: string; onPress: () => void }) {
	const theme = useColors();
	return (
		<PressableScale onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} style={styles.step}>
			<View style={StyleSheet.absoluteFill}>
				<Slant width={46} height={46} color={theme.surfaceLight} />
			</View>
			<Ionicons name={icon} size={23} color={theme.text} />
		</PressableScale>
	);
}

// ---------- The one button ----------

/** Works out what comes next, so there's never a choice to make mid-set. */
function Next({ p, now, current, after, onAdd, onGo, onDone, onFinish }: { p: Props; now?: WorkoutExercise; current?: WorkoutSet; after?: WorkoutExercise; onAdd: () => void; onGo: (id: string) => void; onDone: () => void; onFinish: () => void }) {
	const theme = useColors();
	if (!now) return <Slanted label="Add an exercise" icon="add" onPress={onAdd} />;
	const timed = p.clock && p.session.exercises.find((e) => e.id === p.clock!.exerciseId);
	const timedSet = timed?.sets.find((s) => s.id === p.clock!.setId);
	if (timed && timedSet) return <Slanted label={timed === now ? `Stop at ${p.clock!.text}` : `Stop ${timed.exerciseName}`} icon="stop" color={p.clock!.over ? theme.success : theme.error} onPress={() => p.onClock(timed.id, timedSet, getExerciseTracking(timed) === "time")} />;

	const tracking = getExerciseTracking(now);
	const side = (icon: string, label: string, run: () => void) => (
		<Pressable onPress={run} style={styles.side} accessibilityRole="button" accessibilityLabel={label}>
			<Ionicons name={icon as any} size={26} color={theme.primary} />
		</Pressable>
	);
	if (current && !current.completed) {
		const time = tracking === "time" || tracking === "distance_time";
		const start = () => p.onClock(now.id, current, tracking === "time");
		return (
			<View style={{ flexDirection: "row", alignItems: "center" }}>
				{tracking === "time" ? side("checkmark-circle-outline", "Done without the clock", onDone) : time ? side("play-circle-outline", "Start the clock", start) : side("timer-outline", "Rest", () => p.onRest(now.restBetweenSets || 60))}
				<View style={{ flex: 1 }}>{tracking === "time" ? <Slanted label="Start the clock" icon="play" onPress={start} /> : <Slanted label="Set done" icon="checkmark-sharp" onPress={onDone} />}</View>
			</View>
		);
	}
	return after ? <Slanted label={`Next: ${after.exerciseName}`} icon="arrow-forward" onPress={() => onGo(after.id)} /> : <Slanted label="Finish workout" icon="flag" color={theme.warning} onPress={onFinish} />;
}

/** The bar drains while you breathe. */
function Rest({ left, next, onSet, onSkip }: { left: number; next: string; onSet: (s: number) => void; onSkip: () => void }) {
	const theme = useColors();
	const [total, setTotal] = useState(left);
	useEffect(() => {
		if (left > total) setTotal(left);
	}, [left, total]);
	const [width, setWidth] = useState(0);
	const share = useSharedValue(1);
	useEffect(() => {
		share.value = withTiming(total ? Math.max(0, left - 1) / total : 0, { duration: 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
	}, [left, share, total]);
	const drain = useAnimatedStyle(() => ({ width: width * share.value }));
	const over = left === 0;
	// The numbers sit on both the bar and what's behind it, so it has to suit light text in dark themes.
	const fill = theme.mode === "dark" ? mix(theme.warning, theme.background, 0.5) : theme.warning;
	const set = (s: number) => {
		setTotal(s);
		onSet(s);
	};

	return (
		<Animated.View entering={FadeIn.duration(180)}>
			<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
				<Text style={[styles.meta, { flex: 1, color: theme.textSecondary }]} numberOfLines={1}>
					{next}
				</Text>
				{RESTS.map((s) => (
					<Pressable key={s} onPress={() => set(s)} hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }} style={{ paddingLeft: 14 }} accessibilityRole="button" accessibilityLabel={`Rest ${s} seconds`}>
						<Text style={{ fontSize: 15, fontWeight: "600", color: theme.primary }}>{formatDuration(s)}</Text>
					</Pressable>
				))}
			</View>
			<View style={styles.rest} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible={false}>
				<SlantBar color={theme.surfaceLight} />
				<Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden" }, drain]}>
					<View style={{ width, height: 62 }}>
						<SlantBar color={fill} />
					</View>
					{/* Leans the end of the bar like its sides. */}
					<Svg width={20} height={62} style={{ position: "absolute", right: -1, top: 0 }}>
						<Path d="M20 0V62H0Z" fill={theme.surfaceLight} />
					</Svg>
				</Animated.View>
				{over && <SlantBar color={theme.success} />}
				<Text style={[styles.restTime, { color: over ? inkOn(theme.success) : theme.text }]} accessibilityLiveRegion={over ? "polite" : "none"}>
					{over ? "Go" : formatDuration(left)}
				</Text>
				{!over && (
					<>
						<Pressable onPress={() => onSet(left + 15)} style={styles.restKey} accessibilityRole="button" accessibilityLabel="15 seconds more">
							<Text style={{ fontSize: 16, fontWeight: "700", color: theme.text }}>+15</Text>
						</Pressable>
						<Pressable onPress={onSkip} style={[styles.restKey, { paddingRight: 30 }]} accessibilityRole="button">
							<Text style={{ fontSize: 16, fontWeight: "700", color: theme.text }}>Skip</Text>
						</Pressable>
					</>
				)}
			</View>
		</Animated.View>
	);
}

// ---------- Finishing ----------

function Finish({ visible, p, open, onClose }: { visible: boolean; p: Props; open: number; onClose: () => void }) {
	const theme = useColors();
	const unit = useUnit();
	const [mood, setMood] = useState(3);
	const [energy, setEnergy] = useState(3);
	const [notes, setNotes] = useState("");
	const { sets, volume, distance, duration } = p.totals;
	const facts = [
		[p.elapsed, "time"],
		[String(sets), sets === 1 ? "set" : "sets"],
		volume > 0 ? [volume >= 1000 ? `${(volume / 1000).toFixed(1)}k` : String(volume), `${unit} lifted`] : distance > 0 ? [plain(distance), "km"] : [duration > 0 ? formatDuration(duration) : String(p.session.exercises.length), duration > 0 ? "on the clock" : "exercises"],
	];
	return (
		<Sheet visible={visible} title={open ? "Finish here?" : "All done"} onClose={onClose}>
			<View style={{ flexDirection: "row", marginTop: 4 }}>
				{facts.map(([value, label]) => (
					<View key={label} style={{ flex: 1 }}>
						<Text style={[styles.fact, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
							{value}
						</Text>
						<Text style={[styles.meta, { color: theme.textSecondary }]}>{label}</Text>
					</View>
				))}
			</View>
			{open > 0 && (
				<Text style={[styles.meta, { color: theme.textSecondary, marginTop: 12 }]}>
					{open} {open === 1 ? "set isn't" : "sets aren't"} ticked yet.
				</Text>
			)}
			<Scale title="How was it?" words={MOOD} value={mood} onChange={setMood} color={theme.primary} />
			<Scale title="Energy" words={ENERGY} value={energy} onChange={setEnergy} color={theme.warning} />
			<TextInput
				value={notes}
				onChangeText={setNotes}
				placeholder="Anything to remember? A record, a sore knee"
				placeholderTextColor={theme.textMuted}
				multiline
				style={[styles.notes, { color: theme.text, borderBottomColor: theme.border }]}
				accessibilityLabel="Notes"
			/>
			<Slanted label="Finish workout" icon="flag" onPress={() => p.onFinish(notes, mood, energy)} />
		</Sheet>
	);
}

/** Five slashes, each taller than the last. */
function Scale({ title, words, value, onChange, color }: { title: string; words: string[]; value: number; onChange: (n: number) => void; color: string }) {
	const theme = useColors();
	return (
		<View style={{ marginTop: 24 }}>
			<View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
				<Text style={{ fontSize: 16, fontWeight: "600", color: theme.text }}>{title}</Text>
				<Text style={{ fontSize: 16, fontWeight: "700", color: theme.text }}>{words[value - 1]}</Text>
			</View>
			<View style={{ flexDirection: "row", marginTop: 6 }}>
				{words.map((word, i) => (
					<Pressable key={word} onPress={() => onChange(i + 1)} style={{ flex: 1, height: 58, justifyContent: "flex-end", alignItems: "center" }} accessibilityRole="radio" accessibilityState={{ checked: value === i + 1 }} accessibilityLabel={`${title} ${word}`}>
						<Slant width={56} height={22 + i * 8} color={i < value ? color : theme.surfaceLight} />
					</Pressable>
				))}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	bar: { position: "absolute", left: 8, right: 12, flexDirection: "row", alignItems: "flex-start" },
	close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
	time: { fontFamily: BLOOM_DISPLAY, fontSize: 31, lineHeight: 40, letterSpacing: -0.6, color: "#FFFFFF", fontVariant: ["tabular-nums"] },
	session: { fontSize: 15, lineHeight: 20, color: "#FFFFFF", opacity: 0.88 },
	finish: { height: 44, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
	empty: { flex: 1, paddingHorizontal: 20, paddingTop: 18 },
	title: { flexDirection: "row", alignItems: "flex-start", paddingLeft: 20, paddingRight: 10, paddingTop: 14, paddingBottom: 8 },
	name: { fontSize: 25, lineHeight: 30, fontWeight: "700", letterSpacing: -0.5 },
	more: { width: 44, height: 40, alignItems: "center", justifyContent: "center" },
	meta: { fontSize: 15, lineHeight: 21, fontVariant: ["tabular-nums"] },
	line: { flexDirection: "row", alignItems: "center", minHeight: 58, paddingLeft: 20, paddingRight: 16 },
	lineText: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14, minHeight: 58 },
	number: { width: 18, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
	value: { fontSize: 18, fontWeight: "600", fontVariant: ["tabular-nums"] },
	tick: { width: 50, height: 40, alignItems: "center", justifyContent: "center" },
	open: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
	openHead: { flexDirection: "row", alignItems: "center", minHeight: 40 },
	big: { flex: 1, fontFamily: BLOOM_DISPLAY, fontSize: 32, lineHeight: 40, height: 56, padding: 0, textAlign: "center", textAlignVertical: "center", letterSpacing: -0.8, fontVariant: ["tabular-nums"] },
	across: { flexDirection: "row", alignItems: "center" },
	step: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
	types: { flexDirection: "row", alignItems: "center", gap: 18, marginTop: 10 },
	type: { minHeight: 44, justifyContent: "center" },
	addSet: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 18 },
	foot: { paddingHorizontal: 18, paddingTop: 10 },
	side: { width: 54, height: 58, alignItems: "center", justifyContent: "center", marginLeft: -8 },
	plain: { minHeight: 52, alignItems: "center", justifyContent: "center", marginTop: 4 },
	rest: { height: 62, flexDirection: "row", alignItems: "center", paddingLeft: 32 },
	restTime: { flex: 1, fontFamily: BLOOM_DISPLAY, fontSize: 28, lineHeight: 36, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
	restKey: { height: 62, paddingHorizontal: 12, justifyContent: "center" },
	fact: { fontFamily: BLOOM_DISPLAY, fontSize: 27, lineHeight: 34, letterSpacing: -0.7, fontVariant: ["tabular-nums"] },
	notes: { fontFamily: "BloomSans-Regular", fontSize: 16, lineHeight: 22, minHeight: 48, marginTop: 20, marginBottom: 20, paddingVertical: 10, paddingHorizontal: 0, borderBottomWidth: 1, textAlignVertical: "top" },
});
