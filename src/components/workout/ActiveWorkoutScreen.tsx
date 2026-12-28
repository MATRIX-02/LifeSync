// Active Workout Screen - In-progress workout UI

import { Alert } from "@/src/components/CustomAlert";
import { Theme } from "@/src/context/themeContext";
import { useWorkoutStore } from "@/src/context/workoutStoreDB";
import { playWorkoutMoment } from "@/src/components/bloom/moments/workoutMoment";
import { useIsBloom } from "@/src/context/gameStore";
import {
	EXERCISE_DATABASE,
	matchesExercise,
	getExerciseById,
	getExercisesByMuscle,
	MUSCLE_GROUP_INFO,
} from "@/src/data/exerciseDatabase";
import {
	Exercise,
	MuscleGroup,
	WorkoutExercise,
	WorkoutSet,
} from "@/src/types/workout";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { MutableRefObject, useEffect, useRef, useState } from "react";
import {
	FlatList,
	Modal,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import ExerciseDetailSheet from "./ExerciseDetailSheet";
import { BloomWorkout } from "../bloom/train/BloomWorkout";
import { hideLive, onLivePress, showLive } from "@/src/services/liveActivity";
import { NotificationService } from "@/src/services/notificationService";
import SetFieldInput from "./SetFieldInput";
import {
	preloadTimerSound,
	timerFinished,
	timerTick,
} from "@/src/services/timerAlert";
import {
	defaultSets,
	FIELD_LABEL,
	formatDuration,
	getExerciseTracking,
	getTracking,
	SetField,
	TRACKING_FIELDS,
} from "@/src/data/exerciseTracking";
import { createStyles } from "./ActiveWorkoutScreen.styles";

interface ActiveWorkoutScreenProps {
	theme: Theme;
	onClose: () => void;
	/** Bloom: filled with what Android's back button does here. */
	backRef?: MutableRefObject<(() => void) | null>;
}

type SetType = "normal" | "warmup" | "dropset" | "superset";

/** The first set still to do, in the order of the page. */
function nextSet(session: { exercises: WorkoutExercise[] } | null) {
	for (const e of session?.exercises ?? []) {
		const at = e.sets.findIndex((s) => !s.completed);
		if (at >= 0) return { name: e.exerciseName, set: `set ${at + 1} of ${e.sets.length}`, exercise: e, todo: e.sets[at] };
	}
	return null;
}

export default function ActiveWorkoutScreen({
	theme,
	onClose,
	backRef,
}: ActiveWorkoutScreenProps) {
	const {
		currentSession,
		addExerciseToSession,
		removeExerciseFromSession,
		reorderExercisesInSession,
		updateSetInSession,
		addSetToExercise,
		removeSetFromExercise,
		finishWorkout,
		cancelWorkout,
	} = useWorkoutStore();
	const bloom = useIsBloom();

	const [elapsedTime, setElapsedTime] = useState(0);
	const [restTimer, setRestTimer] = useState<number | null>(null);
	const [isRestTimerRunning, setIsRestTimerRunning] = useState(false);
	/** When the rest ends. Counting seconds instead falls behind while the phone is locked. */
	const [restEndsAt, setRestEndsAt] = useState(0);
	const [showExerciseModal, setShowExerciseModal] = useState(false);
	const [showFinishModal, setShowFinishModal] = useState(false);
	const [showCustomExerciseModal, setShowCustomExerciseModal] = useState(false);
	const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
	// Info sheet for exercises already in the session (no "add" button).
	const [infoExercise, setInfoExercise] = useState<Exercise | null>(null);
	const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | "all">(
		"all",
	);
	const [searchQuery, setSearchQuery] = useState("");
	const [workoutNotes, setWorkoutNotes] = useState("");
	const [workoutMood, setWorkoutMood] = useState(3);
	const [workoutEnergy, setWorkoutEnergy] = useState(3);

	// Custom exercise form
	const [customExerciseName, setCustomExerciseName] = useState("");
	const [customExerciseMuscles, setCustomExerciseMuscles] = useState<
		MuscleGroup[]
	>([]);

	const styles = createStyles(theme);

	// Per-set timer for timed exercises, one at a time. With a target (a plank
	// set planned as 0:30) it counts DOWN and alerts at zero, then KEEPS
	// running as "+0:05" overtime so a forgotten timer still records the real
	// time - the user stops it. Without a target (a run) it simply counts up.
	const [stopwatch, setStopwatch] = useState<{
		exerciseId: string;
		setId: string;
		startedAt: number;
		target?: number;
	} | null>(null);
	const [stopwatchNow, setStopwatchNow] = useState(Date.now());

	useEffect(() => {
		if (!stopwatch) return;
		const id = setInterval(() => setStopwatchNow(Date.now()), 250);
		return () => clearInterval(id);
	}, [stopwatch]);

	const stopwatchSeconds = stopwatch
		? Math.floor((stopwatchNow - stopwatch.startedAt) / 1000)
		: 0;
	// Negative once past the target (overtime).
	const stopwatchRemaining = stopwatch?.target
		? stopwatch.target - stopwatchSeconds
		: null;

	// Elapsed time timer
	useEffect(() => {
		if (!currentSession) return;

		const startTime = new Date(currentSession.startTime).getTime();
		const timer = setInterval(() => {
			const now = Date.now();
			setElapsedTime(Math.floor((now - startTime) / 1000));
		}, 1000);

		return () => clearInterval(timer);
	}, [currentSession]);

	// Rest timer countdown.
	//
	// `restTimer` is deliberately NOT a dependency. It used to be, which meant
	// the interval was torn down and rebuilt on every tick - and, worse, the
	// effect's own `restTimer <= 0` guard returned early once the count reached
	// zero, so the branch that cleared the banner was never reached and 0:00
	// stayed on screen forever. Dismissal is now a separate effect below.
	useEffect(() => {
		if (!isRestTimerRunning) return;

		const timer = setInterval(() => {
			setRestTimer(Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000)));
		}, 1000);

		return () => clearInterval(timer);
	}, [isRestTimerRunning, restEndsAt]);

	// Rest feedback: tick for 3-2-1, buzz + beep at zero.
	useEffect(() => {
		if (!isRestTimerRunning || restTimer === null) return;
		if (restTimer === 0) {
			// Back in the app after it ended: the notification has already said so.
			if (Date.now() - restEndsAt < 3000) void timerFinished();
		} else if (restTimer <= 3) timerTick();
	}, [isRestTimerRunning, restTimer, restEndsAt]);

	// Dismiss the banner once the countdown lands on zero, after holding 0:00
	// briefly so it is actually seen rather than skipping from 0:01 to gone.
	useEffect(() => {
		if (!isRestTimerRunning || restTimer === null || restTimer > 0) return;

		const done = setTimeout(() => {
			setIsRestTimerRunning(false);
			setRestTimer(null);
		}, 1200);

		return () => clearTimeout(done);
	}, [isRestTimerRunning, restTimer]);

	const formatTime = (seconds: number) => {
		const hrs = Math.floor(seconds / 3600);
		const mins = Math.floor((seconds % 3600) / 60);
		const secs = seconds % 60;
		if (hrs > 0) {
			return `${hrs}:${mins.toString().padStart(2, "0")}:${secs
				.toString()
				.padStart(2, "0")}`;
		}
		return `${mins}:${secs.toString().padStart(2, "0")}`;
	};

	const startRestTimer = (seconds: number) => {
		// The set just ticked off is in the store before it is in this render.
		const nextUp = nextSet(useWorkoutStore.getState().currentSession);
		preloadTimerSound();
		setRestTimer(seconds);
		setRestEndsAt(Date.now() + seconds * 1000);
		setIsRestTimerRunning(true);
		// Backup alert if the phone is locked or the app is in the background.
		void NotificationService.scheduleWorkoutTimer(
			"rest",
			seconds,
			"Rest over 💪",
			"Time for your next set.",
			{ title: "Rest is over", body: nextUp ? `Next: ${nextUp.name}, ${nextUp.set}.` : "Time for your next set." },
		);
	};

	const stopRestTimer = () => {
		setIsRestTimerRunning(false);
		setRestTimer(null);
		void NotificationService.cancelWorkoutTimer("rest");
	};

	// Beside the camera and on the lock screen: the rest, the timed set, or how
	// long the workout has been going. Redrawn only when one of those changes;
	// the phone keeps the clock running by itself.
	const upNext = nextSet(currentSession);
	const upNextText = upNext ? `${upNext.name}, ${upNext.set}` : "Every set is done";
	const timing = stopwatch && currentSession?.exercises.find((e) => e.id === stopwatch.exerciseId)?.exerciseName;
	const sessionStart = currentSession ? new Date(currentSession.startTime).getTime() : 0;
	const sessionName = currentSession?.name ?? "";
	const setsDone = currentSession?.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completed).length, 0) ?? 0;
	const setsEach = currentSession?.exercises.map((e) => e.sets.length).join() ?? "";
	// A hold is timed; everything else is simply done.
	const upNextTimed = !!upNext && getTracking(upNext.exercise.exerciseId) === "time";
	const upNextId = upNext?.todo.id;
	useEffect(() => {
		if (!sessionStart) return;
		void showLive("workout", {
			...(setsEach && { progress: setsDone, parts: setsEach.split(",").map(Number) }),
			buttons: isRestTimerRunning
				? [
						{ id: "more", title: "+30 s" },
						{ id: "skip", title: "Skip rest" },
					]
				: stopwatch
					? [{ id: "stop", title: "Stop" }]
					: upNextId
						? [upNextTimed ? { id: "start", title: "Start" } : { id: "set", title: "Set done" }]
						: [],
			...(isRestTimerRunning
				? { title: "Rest", text: `Next: ${upNextText}`, endsAt: restEndsAt }
				: stopwatch
					? {
							title: timing || "Set",
							text: sessionName,
							...(stopwatch.target
								? { endsAt: stopwatch.startedAt + stopwatch.target * 1000 }
								: { startedAt: stopwatch.startedAt }),
						}
					: { title: sessionName || "Workout", text: upNextText, startedAt: sessionStart }),
			// Nobody trains this long: the app was closed halfway.
			expiresAt: sessionStart + 5 * 3600_000,
		});
	}, [isRestTimerRunning, restEndsAt, stopwatch, timing, sessionStart, sessionName, upNextText, setsDone, setsEach, upNextTimed, upNextId]);

	// The same as pressing it on the page. Held in a ref: the notification outlives many renders.
	const pressRef = useRef<(action: string) => void>(() => {});
	pressRef.current = (action) => {
		const running = stopwatch && currentSession?.exercises.find((e) => e.id === stopwatch.exerciseId);
		const runningSet = running?.sets.find((s) => s.id === stopwatch?.setId);
		if (action === "skip") stopRestTimer();
		else if (action === "more" && isRestTimerRunning) startRestTimer(Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000)) + 30);
		else if (action === "stop" && running && runningSet) toggleStopwatch(running.id, runningSet, getTracking(running.exerciseId) === "time");
		else if (action === "start" && upNext && !stopwatch) toggleStopwatch(upNext.exercise.id, upNext.todo, true);
		else if (action === "set" && upNext && !isRestTimerRunning) handleSetComplete(upNext.exercise.id, upNext.todo.id, true);
	};
	useEffect(() => onLivePress("workout", (action) => pressRef.current(action)), []);

	// Leaving the workout screen: no stray timer alerts afterwards.
	useEffect(
		() => () => {
			void NotificationService.cancelWorkoutTimer();
			void hideLive("workout");
		},
		[],
	);

	const handleAddExercise = (exercise: Exercise) => {
		const newExercise: WorkoutExercise = {
			id: `ex_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
			exerciseId: exercise.id,
			exerciseName: exercise.name,
			targetMuscles: exercise.targetMuscles,
			// Starts with values that fit how it's measured: a plank gets 0:30,
			// a run gets an empty distance + time, a bench press 10 reps.
			sets: defaultSets(getTracking(exercise.id, exercise.category), 1, "set_"),
			targetSets: 3,
			restBetweenSets: 60,
			order: currentSession?.exercises.length || 0,
		};
		addExerciseToSession(newExercise);
		setShowExerciseModal(false);
	};

	const handleAddCustomExercise = () => {
		if (!customExerciseName.trim()) {
			Alert.alert("Error", "Please enter an exercise name");
			return;
		}
		if (customExerciseMuscles.length === 0) {
			Alert.alert("Error", "Please select at least one target muscle");
			return;
		}
		addCustomExercise(customExerciseName.trim(), customExerciseMuscles);
		setCustomExerciseName("");
		setCustomExerciseMuscles([]);
		setShowCustomExerciseModal(false);
		setShowExerciseModal(false);
	};

	const addCustomExercise = (name: string, muscles: MuscleGroup[]) => {
		const newExercise: WorkoutExercise = {
			id: `custom_ex_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
			exerciseId: `custom_${Date.now()}`,
			exerciseName: name,
			targetMuscles: muscles,
			sets: [
				{
					id: `set_1`,
					setNumber: 1,
					reps: 10,
					weight: 0,
					completed: false,
					isWarmup: false,
					isDropset: false,
				},
			],
			targetSets: 3,
			restBetweenSets: 60,
			order: currentSession?.exercises.length || 0,
		};
		addExerciseToSession(newExercise);
	};

	const toggleCustomMuscle = (muscle: MuscleGroup) => {
		if (customExerciseMuscles.includes(muscle)) {
			setCustomExerciseMuscles(
				customExerciseMuscles.filter((m) => m !== muscle),
			);
		} else {
			setCustomExerciseMuscles([...customExerciseMuscles, muscle]);
		}
	};

	const handleSetComplete = (
		exerciseId: string,
		setId: string,
		completed: boolean,
	) => {
		updateSetInSession(exerciseId, setId, { completed });
		if (completed) {
			// Auto-start rest timer
			const exercise = currentSession?.exercises.find(
				(e) => e.id === exerciseId,
			);
			if (exercise) {
				startRestTimer(exercise.restBetweenSets);
			}
		}
	};

	const handleUpdateSet = (
		exerciseId: string,
		setId: string,
		field: SetField,
		value: number,
	) => {
		updateSetInSession(exerciseId, setId, { [field]: value });
	};

	const lastTickRef = useRef<number | null>(null);
	const alertedRef = useRef(false);

	const toggleStopwatch = (
		exerciseId: string,
		set: WorkoutSet,
		isTimeOnly: boolean,
	) => {
		const running =
			stopwatch?.exerciseId === exerciseId && stopwatch.setId === set.id;
		if (running) {
			// Saves the real elapsed time, overtime included.
			updateSetInSession(exerciseId, set.id, { duration: stopwatchSeconds });
			setStopwatch(null);
			alertedRef.current = false;
			void NotificationService.cancelWorkoutTimer("set");
			// A hold is done when you stop the clock; runs still need a distance.
			if (isTimeOnly && !set.completed)
				handleSetComplete(exerciseId, set.id, true);
			return;
		}
		// Starting a new one saves whatever another running stopwatch had.
		if (stopwatch)
			updateSetInSession(stopwatch.exerciseId, stopwatch.setId, {
				duration: stopwatchSeconds,
			});
		const now = Date.now();
		const target = isTimeOnly && set.duration ? set.duration : undefined;
		setStopwatchNow(now);
		preloadTimerSound();
		alertedRef.current = false;
		lastTickRef.current = null;
		// Holds count down from their planned time; runs count up.
		setStopwatch({ exerciseId, setId: set.id, startedAt: now, target });
		if (target) {
			const name =
				currentSession?.exercises.find((e) => e.id === exerciseId)
					?.exerciseName ?? "Set";
			void NotificationService.scheduleWorkoutTimer(
				"set",
				target,
				`${name} done ⏱️`,
				`${formatDuration(target)} is up — open the app to stop the timer.`,
				{ title: `${name}: time`, body: `${formatDuration(target)} done. Open LifeSync to stop the clock.` },
			);
		} else void NotificationService.cancelWorkoutTimer("set");
	};

	// Countdown feedback: tick for the last 3 seconds, buzz + beep once at
	// zero. The timer keeps running into overtime until the user stops it.
	useEffect(() => {
		if (stopwatchRemaining === null) return;
		if (stopwatchRemaining <= 0) {
			if (!alertedRef.current) {
				alertedRef.current = true;
				void timerFinished();
			}
			return;
		}
		if (stopwatchRemaining <= 3 && lastTickRef.current !== stopwatchRemaining) {
			lastTickRef.current = stopwatchRemaining;
			timerTick();
		}
	}, [stopwatchRemaining]);

	const handleSetTypeChange = (
		exerciseId: string,
		setId: string,
		setType: SetType,
	) => {
		const updates: Partial<WorkoutSet> = {
			isWarmup: setType === "warmup",
			isDropset: setType === "dropset",
			isSuperset: setType === "superset",
		};
		updateSetInSession(exerciseId, setId, updates);
	};

	const handleFinishWorkout = async (
		notes = workoutNotes,
		mood = workoutMood,
		energy = workoutEnergy,
	) => {
		const finished = currentSession;
		setShowFinishModal(false);
		await finishWorkout(notes, mood, energy);
		onClose();
		// The session only leaves the store once it is saved.
		if (bloom && finished && !useWorkoutStore.getState().currentSession) {
			playWorkoutMoment(finished.id);
		}
	};

	const handleCancelWorkout = () => {
		Alert.alert(
			"Cancel Workout?",
			"Are you sure you want to cancel? All progress will be lost.",
			[
				{ text: "Keep Going", style: "cancel" },
				{
					text: "Cancel Workout",
					style: "destructive",
					onPress: () => {
						cancelWorkout();
						onClose();
					},
				},
			],
		);
	};

	const moveExerciseUp = (index: number) => {
		if (index === 0) return;
		reorderExercisesInSession(index, index - 1);
	};

	const moveExerciseDown = (index: number) => {
		if (!currentSession || index === currentSession.exercises.length - 1)
			return;
		reorderExercisesInSession(index, index + 1);
	};

	const getTotalVolume = () => {
		if (!currentSession) return 0;
		let volume = 0;
		currentSession.exercises.forEach((ex) => {
			ex.sets.forEach((set) => {
				if (set.completed && set.weight && set.reps) {
					volume += set.weight * set.reps;
				}
			});
		});
		return Math.round(volume);
	};

	const sumCompleted = (field: "duration" | "distance") =>
		currentSession
			? currentSession.exercises.reduce(
					(total, ex) =>
						total +
						ex.sets
							.filter((s) => s.completed)
							.reduce((n, s) => n + (s[field] || 0), 0),
					0,
				)
			: 0;

	const getCompletedSets = () => {
		if (!currentSession) return 0;
		return currentSession.exercises.reduce(
			(total, ex) => total + ex.sets.filter((s) => s.completed).length,
			0,
		);
	};

	const filteredExercises =
		selectedMuscle === "all"
			? EXERCISE_DATABASE
			: getExercisesByMuscle(selectedMuscle);

	const searchedExercises = searchQuery
		? filteredExercises.filter((e) => matchesExercise(e, searchQuery))
		: filteredExercises;

	if (!currentSession) {
		return (
			<View style={styles.container}>
				<Text style={styles.errorText}>No active workout session</Text>
			</View>
		);
	}

	if (bloom) {
		return (
			<>
				<BloomWorkout
					session={currentSession}
					elapsed={formatTime(elapsedTime)}
					rest={isRestTimerRunning ? restTimer : null}
					onRest={startRestTimer}
					onSkipRest={stopRestTimer}
					clock={
						stopwatch && {
							exerciseId: stopwatch.exerciseId,
							setId: stopwatch.setId,
							text:
								stopwatchRemaining === null
									? formatDuration(stopwatchSeconds)
									: stopwatchRemaining > 0
										? formatDuration(stopwatchRemaining)
										: `+${formatDuration(-stopwatchRemaining)}`,
							over: stopwatchRemaining !== null && stopwatchRemaining <= 0,
						}
					}
					onClock={toggleStopwatch}
					onUpdate={handleUpdateSet}
					onType={handleSetTypeChange}
					onCheck={handleSetComplete}
					onAddSet={addSetToExercise}
					onRemoveSet={removeSetFromExercise}
					onMove={reorderExercisesInSession}
					onRemove={removeExerciseFromSession}
					onAdd={handleAddExercise}
					onCreate={addCustomExercise}
					onInfo={setInfoExercise}
					totals={{
						sets: getCompletedSets(),
						volume: getTotalVolume(),
						distance: sumCompleted("distance"),
						duration: sumCompleted("duration"),
					}}
					onFinish={handleFinishWorkout}
					onLeave={() => {
						cancelWorkout();
						onClose();
					}}
					backRef={backRef}
				/>
				<ExerciseDetailSheet
					exercise={infoExercise}
					theme={theme}
					onClose={() => setInfoExercise(null)}
				/>
			</>
		);
	}

	return (
		<View style={styles.container}>
			{/* Header */}
			<View style={styles.header}>
				<TouchableOpacity
					onPress={handleCancelWorkout}
					style={styles.headerButton}
				>
					<Ionicons name="close" size={24} color={theme.text} />
				</TouchableOpacity>
				<View style={styles.headerCenter}>
					<Text style={styles.workoutName}>{currentSession.name}</Text>
					<View style={styles.timerContainer}>
						<Ionicons name="time-outline" size={16} color={theme.primary} />
						<Text style={styles.timerText}>{formatTime(elapsedTime)}</Text>
					</View>
				</View>
				<TouchableOpacity
					onPress={() => setShowFinishModal(true)}
					style={[styles.headerButton, styles.finishButton]}
				>
					<Text style={styles.finishButtonText}>Finish</Text>
				</TouchableOpacity>
			</View>

			{/* Rest Timer Banner */}
			{isRestTimerRunning && restTimer !== null && (
				<View
					style={[
						styles.restTimerBanner,
						restTimer === 0 && { backgroundColor: theme.success },
					]}
				>
					<View style={styles.restTimerContent}>
						<Text style={styles.restTimerLabel}>
							{restTimer === 0 ? "Rest complete" : "Rest Time"}
						</Text>
						<Text style={styles.restTimerValue}>{formatTime(restTimer)}</Text>
					</View>
					{restTimer > 0 && (
						<TouchableOpacity onPress={stopRestTimer} style={styles.skipButton}>
							<Text style={styles.skipButtonText}>Skip</Text>
						</TouchableOpacity>
					)}
				</View>
			)}

			{/* Stats Bar */}
			<View style={styles.statsBar}>
				<View style={styles.statItem}>
					<Text style={styles.statValue}>
						{currentSession.exercises.length}
					</Text>
					<Text style={styles.statLabel}>Exercises</Text>
				</View>
				<View style={styles.statDivider} />
				<View style={styles.statItem}>
					<Text style={styles.statValue}>{getCompletedSets()}</Text>
					<Text style={styles.statLabel}>Sets Done</Text>
				</View>
				<View style={styles.statDivider} />
				{/* Show what this workout is actually made of: lifting volume,
				    distance for cardio, or time for holds/stretches. */}
				<View style={styles.statItem}>
					<Text style={styles.statValue}>
						{getTotalVolume() > 0
							? getTotalVolume() > 1000
								? `${(getTotalVolume() / 1000).toFixed(1)}k`
								: getTotalVolume()
							: sumCompleted("distance") > 0
								? +sumCompleted("distance").toFixed(2)
								: formatDuration(sumCompleted("duration"))}
					</Text>
					<Text style={styles.statLabel}>
						{getTotalVolume() > 0
							? "Volume (kg)"
							: sumCompleted("distance") > 0
								? "Distance (km)"
								: "Active time"}
					</Text>
				</View>
			</View>

			{/* Exercises List */}
			<ScrollView
				style={styles.exerciseList}
				showsVerticalScrollIndicator={false}
			>
				{currentSession.exercises.map((exercise, exIndex) => (
					<View key={exercise.id} style={styles.exerciseCard}>
						<View style={styles.exerciseHeader}>
							{/* Reorder Buttons */}
							<View style={styles.reorderButtons}>
								<TouchableOpacity
									style={[
										styles.reorderBtn,
										exIndex === 0 && styles.reorderBtnDisabled,
									]}
									onPress={() => moveExerciseUp(exIndex)}
									disabled={exIndex === 0}
								>
									<Ionicons
										name="chevron-up"
										size={16}
										color={exIndex === 0 ? theme.border : theme.textMuted}
									/>
								</TouchableOpacity>
								<TouchableOpacity
									style={[
										styles.reorderBtn,
										exIndex === currentSession.exercises.length - 1 &&
											styles.reorderBtnDisabled,
									]}
									onPress={() => moveExerciseDown(exIndex)}
									disabled={exIndex === currentSession.exercises.length - 1}
								>
									<Ionicons
										name="chevron-down"
										size={16}
										color={
											exIndex === currentSession.exercises.length - 1
												? theme.border
												: theme.textMuted
										}
									/>
								</TouchableOpacity>
							</View>
							<View style={styles.exerciseInfo}>
								<Text style={styles.exerciseOrder}>#{exIndex + 1}</Text>
								<Text style={styles.exerciseName}>{exercise.exerciseName}</Text>
							</View>
							<View style={styles.exerciseActions}>
								{getExerciseById(exercise.exerciseId) && (
									<TouchableOpacity
										onPress={() =>
											setInfoExercise(getExerciseById(exercise.exerciseId) ?? null)
										}
										hitSlop={10}
										style={styles.addSetButton}
									>
										<Ionicons
											name="information-circle-outline"
											size={22}
											color={theme.textSecondary}
										/>
									</TouchableOpacity>
								)}
								<TouchableOpacity
									style={styles.addSetButton}
									onPress={() => addSetToExercise(exercise.id)}
								>
									<Ionicons name="add" size={20} color={theme.primary} />
								</TouchableOpacity>
								<TouchableOpacity
									style={styles.removeExerciseButton}
									onPress={() => {
										Alert.alert(
											"Remove Exercise",
											`Remove "${exercise.exerciseName}" from this workout?`,
											[
												{ text: "Cancel", style: "cancel" },
												{
													text: "Remove",
													style: "destructive",
													onPress: () => removeExerciseFromSession(exercise.id),
												},
											],
										);
									}}
								>
									<Ionicons
										name="trash-outline"
										size={18}
										color={theme.error}
									/>
								</TouchableOpacity>
							</View>
						</View>

						{/* Muscle Tags */}
						<View style={styles.muscleTagsRow}>
							{exercise.targetMuscles.slice(0, 3).map((muscle) => (
								<View
									key={muscle}
									style={[
										styles.muscleTag,
										{
											backgroundColor:
												(MUSCLE_GROUP_INFO[muscle]?.color || theme.primary) +
												"20",
										},
									]}
								>
									<Text
										style={[
											styles.muscleTagText,
											{
												color:
													MUSCLE_GROUP_INFO[muscle]?.color || theme.primary,
											},
										]}
									>
										{MUSCLE_GROUP_INFO[muscle]?.name || muscle}
									</Text>
								</View>
							))}
						</View>

						{/* Sets Table Header - columns follow how the exercise is measured */}
						<View style={styles.setsHeader}>
							<Text style={[styles.setHeaderText, styles.setCol]}>SET</Text>
							<Text style={[styles.setHeaderText, styles.typeCol]}>TYPE</Text>
							{TRACKING_FIELDS[getExerciseTracking(exercise)].map((f) => (
								<Text key={f} style={[styles.setHeaderText, styles.valueCol]}>
									{FIELD_LABEL[f]}
								</Text>
							))}
							<Text style={[styles.setHeaderText, styles.checkCol]}>
								<Ionicons name="checkmark" size={18} />
							</Text>
						</View>

						{/* Sets Rows */}
						{exercise.sets.map((set, setIndex) => (
							<View
								key={set.id}
								style={[
									styles.setRow,
									set.completed && styles.setRowCompleted,
									set.isWarmup && styles.setRowWarmup,
									set.isDropset && styles.setRowDropset,
								]}
							>
								<Text style={[styles.setText, styles.setCol]}>
									{set.setNumber}
								</Text>
								<TouchableOpacity
									style={[styles.typeCol, styles.typeButton]}
									onPress={() => {
										const types: SetType[] = [
											"normal",
											"warmup",
											"dropset",
											"superset",
										];
										const currentType = set.isWarmup
											? "warmup"
											: set.isDropset
												? "dropset"
												: set.isSuperset
													? "superset"
													: "normal";
										const nextIndex =
											(types.indexOf(currentType) + 1) % types.length;
										handleSetTypeChange(exercise.id, set.id, types[nextIndex]);
									}}
									onLongPress={() => {
										Alert.alert(
											"Set Types",
											"• Normal: Regular working set\n• Warm-up: Lighter weight to prepare muscles\n• Drop: Reduce weight immediately after a set\n• Superset: Paired with next exercise\n\nTap to cycle through types.",
										);
									}}
								>
									<Text
										style={[
											styles.typeText,
											set.isWarmup && styles.typeTextWarmup,
											set.isDropset && styles.typeTextDropset,
											set.isSuperset && styles.typeTextSuperset,
										]}
									>
										{set.isWarmup
											? "Warmup"
											: set.isDropset
												? "Dropset"
												: set.isSuperset
													? "Superset"
													: "Normal"}
									</Text>
								</TouchableOpacity>
								{TRACKING_FIELDS[getExerciseTracking(exercise)].map((f) => {
									const tracking = getExerciseTracking(exercise);
									if (f !== "duration")
										return (
											<SetFieldInput
												key={f}
												field={f}
												value={set[f]}
												onChange={(v) =>
													handleUpdateSet(exercise.id, set.id, f, v)
												}
												style={[styles.setInput, styles.valueCol]}
												placeholderTextColor={theme.textMuted}
											/>
										);
									const running =
										stopwatch?.exerciseId === exercise.id &&
										stopwatch.setId === set.id;
									return (
										<View key={f} style={[styles.valueCol, styles.timeCell]}>
											{running ? (
												<Text
													style={[
														styles.setInput,
														styles.timeRunning,
														stopwatchRemaining !== null &&
															stopwatchRemaining <= 0 &&
															styles.timeOvertime,
													]}
												>
													{stopwatchRemaining === null
														? formatDuration(stopwatchSeconds)
														: stopwatchRemaining > 0
															? formatDuration(stopwatchRemaining)
															: `+${formatDuration(-stopwatchRemaining)}`}
												</Text>
											) : (
												<SetFieldInput
													field="duration"
													value={set.duration}
													onChange={(v) =>
														handleUpdateSet(exercise.id, set.id, "duration", v)
													}
													style={[styles.setInput, styles.timeInput]}
													placeholderTextColor={theme.textMuted}
												/>
											)}
											<TouchableOpacity
												hitSlop={8}
												onPress={() =>
													toggleStopwatch(
														exercise.id,
														set,
														tracking === "time",
													)
												}
											>
												<Ionicons
													name={running ? "stop-circle" : "play-circle-outline"}
													size={22}
													color={running ? theme.error : theme.primary}
												/>
											</TouchableOpacity>
										</View>
									);
								})}
								<TouchableOpacity
									style={[
										styles.checkButton,
										styles.checkCol,
										set.completed && styles.checkButtonDone,
									]}
									onPress={() =>
										handleSetComplete(exercise.id, set.id, !set.completed)
									}
								>
									<Ionicons
										name={set.completed ? "checkmark" : "checkmark-outline"}
										size={18}
										color={set.completed ? "#FFFFFF" : theme.textMuted}
									/>
								</TouchableOpacity>
							</View>
						))}

						{/* Quick Rest Timers */}
						<View style={styles.quickRestRow}>
							<Text style={styles.quickRestLabel}>Rest:</Text>
							{[30, 60, 90, 120].map((secs) => (
								<TouchableOpacity
									key={secs}
									style={styles.quickRestButton}
									onPress={() => startRestTimer(secs)}
								>
									<Text style={styles.quickRestText}>{secs}s</Text>
								</TouchableOpacity>
							))}
						</View>
					</View>
				))}

				{/* Add Exercise Button */}
				<TouchableOpacity
					style={styles.addExerciseButton}
					onPress={() => setShowExerciseModal(true)}
				>
					<Ionicons name="add-circle" size={24} color={theme.primary} />
					<Text style={styles.addExerciseText}>Add Exercise</Text>
				</TouchableOpacity>

				<View style={{ height: 100 }} />
			</ScrollView>

			{/* Add Exercise Modal */}
			<Modal visible={showExerciseModal} animationType="slide" transparent>
				<View style={styles.modalOverlay}>
					<View style={styles.modalContent}>
						<View style={styles.modalHeader}>
							<TouchableOpacity onPress={() => setShowExerciseModal(false)}>
								<Ionicons name="close" size={24} color={theme.text} />
							</TouchableOpacity>
							<Text style={styles.modalTitle}>Add Exercise</Text>
							<TouchableOpacity
								onPress={() => setShowCustomExerciseModal(true)}
							>
								<Ionicons
									name="create-outline"
									size={24}
									color={theme.primary}
								/>
							</TouchableOpacity>
						</View>

						{/* Create Custom Exercise Button */}
						<TouchableOpacity
							style={styles.createCustomButton}
							onPress={() => setShowCustomExerciseModal(true)}
						>
							<Ionicons name="add-circle" size={20} color={theme.primary} />
							<Text style={styles.createCustomText}>
								Create Custom Exercise
							</Text>
						</TouchableOpacity>

						{/* Search */}
						<View style={styles.searchContainer}>
							<Ionicons name="search" size={20} color={theme.textMuted} />
							<TextInput
								style={styles.searchInput}
								placeholder="Search exercises..."
								placeholderTextColor={theme.textMuted}
								value={searchQuery}
								onChangeText={setSearchQuery}
							/>
						</View>

						{/* Muscle Filter */}
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							style={styles.muscleFilterScroll}
						>
							<TouchableOpacity
								style={[
									styles.muscleFilterChip,
									selectedMuscle === "all" && styles.muscleFilterChipActive,
								]}
								onPress={() => setSelectedMuscle("all")}
							>
								<Text
									style={[
										styles.muscleFilterText,
										selectedMuscle === "all" && styles.muscleFilterTextActive,
									]}
								>
									All
								</Text>
							</TouchableOpacity>
							{Object.entries(MUSCLE_GROUP_INFO).map(([key, info]) => (
								<TouchableOpacity
									key={key}
									style={[
										styles.muscleFilterChip,
										selectedMuscle === key && styles.muscleFilterChipActive,
									]}
									onPress={() => setSelectedMuscle(key as MuscleGroup)}
								>
									<Text
										style={[
											styles.muscleFilterText,
											selectedMuscle === key && styles.muscleFilterTextActive,
										]}
									>
										{info.name}
									</Text>
								</TouchableOpacity>
							))}
						</ScrollView>

						{/* Exercise List */}
						<FlatList
							data={searchedExercises}
							keyExtractor={(item) => item.id}
							renderItem={({ item }) => (
								<TouchableOpacity
									style={styles.exerciseListItem}
									onPress={() => handleAddExercise(item)}
								>
									<View style={styles.exerciseListItemContent}>
										<Text style={styles.exerciseListItemName}>{item.name}</Text>
										<Text style={styles.exerciseListItemMuscles}>
											{item.targetMuscles
												.map(
													(m: MuscleGroup) => MUSCLE_GROUP_INFO[m]?.name || m,
												)
												.join(", ")}
										</Text>
									</View>
									<TouchableOpacity
										onPress={() => setDetailExercise(item)}
										hitSlop={10}
										style={styles.exerciseListItemInfo}
									>
										<Ionicons
											name="information-circle-outline"
											size={24}
											color={theme.textSecondary}
										/>
									</TouchableOpacity>
									<Ionicons
										name="add-circle-outline"
										size={24}
										color={theme.primary}
									/>
								</TouchableOpacity>
							)}
							style={styles.exerciseListModal}
						/>
					</View>
				</View>
			</Modal>

			{/* Custom Exercise Modal */}
			<Modal
				visible={showCustomExerciseModal}
				animationType="slide"
				transparent
			>
				<View style={styles.modalOverlay}>
					<View style={styles.customExerciseModal}>
						<View style={styles.modalHeader}>
							<TouchableOpacity
								onPress={() => setShowCustomExerciseModal(false)}
							>
								<Ionicons name="arrow-back" size={24} color={theme.text} />
							</TouchableOpacity>
							<Text style={styles.modalTitle}>Custom Exercise</Text>
							<TouchableOpacity onPress={handleAddCustomExercise}>
								<Text style={styles.modalActionText}>Add</Text>
							</TouchableOpacity>
						</View>

						<ScrollView style={styles.customExerciseContent}>
							{/* Exercise Name */}
							<View style={styles.customInputGroup}>
								<Text style={styles.customInputLabel}>Exercise Name</Text>
								<TextInput
									style={styles.customTextInput}
									placeholder="e.g., Bulgarian Split Squat"
									placeholderTextColor={theme.textMuted}
									value={customExerciseName}
									onChangeText={setCustomExerciseName}
								/>
							</View>

							{/* Target Muscles */}
							<View style={styles.customInputGroup}>
								<Text style={styles.customInputLabel}>
									Target Muscles ({customExerciseMuscles.length} selected)
								</Text>
								<View style={styles.muscleChipsGrid}>
									{Object.entries(MUSCLE_GROUP_INFO).map(([key, info]) => (
										<TouchableOpacity
											key={key}
											style={[
												styles.customMuscleChip,
												customExerciseMuscles.includes(key as MuscleGroup) &&
													styles.customMuscleChipActive,
											]}
											onPress={() => toggleCustomMuscle(key as MuscleGroup)}
										>
											<Text
												style={[
													styles.customMuscleChipText,
													customExerciseMuscles.includes(key as MuscleGroup) &&
														styles.customMuscleChipTextActive,
												]}
											>
												{info.name}
											</Text>
										</TouchableOpacity>
									))}
								</View>
							</View>
						</ScrollView>
					</View>
				</View>
			</Modal>

			{/* Finish Workout Modal */}
			<Modal visible={showFinishModal} animationType="slide" transparent>
				<View style={styles.modalOverlay}>
					<View style={styles.finishModalContent}>
						<View style={styles.modalHeader}>
							<TouchableOpacity onPress={() => setShowFinishModal(false)}>
								<Ionicons name="close" size={24} color={theme.text} />
							</TouchableOpacity>
							<Text style={styles.modalTitle}>Finish Workout</Text>
							<View style={{ width: 24 }} />
						</View>

						{/* Summary */}
						<View style={styles.finishSummary}>
							<View style={styles.finishSummaryItem}>
								<Text style={styles.finishSummaryValue}>
									{formatTime(elapsedTime)}
								</Text>
								<Text style={styles.finishSummaryLabel}>Duration</Text>
							</View>
							<View style={styles.finishSummaryItem}>
								<Text style={styles.finishSummaryValue}>
									{currentSession.exercises.length}
								</Text>
								<Text style={styles.finishSummaryLabel}>Exercises</Text>
							</View>
							<View style={styles.finishSummaryItem}>
								<Text style={styles.finishSummaryValue}>
									{getCompletedSets()}
								</Text>
								<Text style={styles.finishSummaryLabel}>Sets</Text>
							</View>
							{getTotalVolume() > 0 && (
								<View style={styles.finishSummaryItem}>
									<Text style={styles.finishSummaryValue}>
										{(getTotalVolume() / 1000).toFixed(1)}k
									</Text>
									<Text style={styles.finishSummaryLabel}>Volume</Text>
								</View>
							)}
							{sumCompleted("distance") > 0 && (
								<View style={styles.finishSummaryItem}>
									<Text style={styles.finishSummaryValue}>
										{+sumCompleted("distance").toFixed(2)} km
									</Text>
									<Text style={styles.finishSummaryLabel}>Distance</Text>
								</View>
							)}
							{sumCompleted("duration") > 0 && (
								<View style={styles.finishSummaryItem}>
									<Text style={styles.finishSummaryValue}>
										{formatDuration(sumCompleted("duration"))}
									</Text>
									<Text style={styles.finishSummaryLabel}>Timed</Text>
								</View>
							)}
						</View>

						{/* Mood Selection */}
						<View style={styles.moodSection}>
							<Text style={styles.moodLabel}>How was your workout?</Text>
							<View style={styles.moodRow}>
								{[1, 2, 3, 4, 5].map((mood) => (
									<TouchableOpacity
										key={mood}
										style={[
											styles.moodButton,
											workoutMood === mood && styles.moodButtonActive,
										]}
										onPress={() => setWorkoutMood(mood)}
									>
										<Text
											style={[
												styles.moodEmoji,
												workoutMood === mood && styles.moodEmojiActive,
											]}
										>
											{mood === 1
												? "😫"
												: mood === 2
													? "😕"
													: mood === 3
														? "😐"
														: mood === 4
															? "😊"
															: "🔥"}
										</Text>
									</TouchableOpacity>
								))}
							</View>
						</View>

						{/* Energy Selection */}
						<View style={styles.moodSection}>
							<Text style={styles.moodLabel}>Energy Level</Text>
							<View style={styles.moodRow}>
								{[1, 2, 3, 4, 5].map((energy) => (
									<TouchableOpacity
										key={energy}
										style={[
											styles.energyButton,
											workoutEnergy === energy && styles.energyButtonActive,
										]}
										onPress={() => setWorkoutEnergy(energy)}
									>
										<Ionicons
											name={workoutEnergy >= energy ? "flash" : "flash-outline"}
											size={24}
											color={
												workoutEnergy >= energy
													? theme.warning
													: theme.textMuted
											}
										/>
									</TouchableOpacity>
								))}
							</View>
						</View>

						{/* Notes */}
						<View style={styles.notesSection}>
							<Text style={styles.moodLabel}>Notes (Optional)</Text>
							<TextInput
								style={styles.notesInput}
								placeholder="How did it go? Any PRs?"
								placeholderTextColor={theme.textMuted}
								value={workoutNotes}
								onChangeText={setWorkoutNotes}
								multiline
								numberOfLines={3}
							/>
						</View>

						{/* Finish Button */}
						<TouchableOpacity
							style={styles.finishWorkoutButton}
							onPress={() => handleFinishWorkout()}
						>
							<Text style={styles.finishWorkoutButtonText}>
								Complete Workout
							</Text>
							<Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
						</TouchableOpacity>
					</View>
				</View>
			</Modal>

			<ExerciseDetailSheet
				exercise={detailExercise}
				theme={theme}
				onClose={() => setDetailExercise(null)}
				onAdd={(ex) => {
					setDetailExercise(null);
					handleAddExercise(ex);
				}}
			/>

			<ExerciseDetailSheet
				exercise={infoExercise}
				theme={theme}
				onClose={() => setInfoExercise(null)}
			/>
		</View>
	);
}
