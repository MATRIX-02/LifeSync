// The Bloom home screen widgets (Android). Same rules as the other widgets:
// only react-native-android-widget parts, no hooks, no theme context.
import { characterById, CharacterId } from "@/src/constants/characters";
import { dayPart, SCENES } from "@/src/constants/scenes";
import type { StageId } from "@/src/services/game/xp";
import React, { ReactNode } from "react";
import { FlexWidget, ImageWidget, ListWidget, OverlapWidget, SvgWidget, TextWidget } from "react-native-android-widget";
import type { FinanceSnapshot } from "../FinanceWidget";
import { HABIT_DONE_ACTION, WidgetHabit } from "../TodayHabitsWidget";
import { isHex, resolveColors, WidgetColors } from "../widgetTheme";
import { blend, circleSvg, flameSvg, glassSvg, lotusSvg, pondSvg, shadeSvg, weekSvg } from "./art";

export const YOU_WIDGET = "You";
export const LOTUS_WIDGET = "Lotus";
export const WATER_WIDGET = "Water";
export const TRAIN_WIDGET = "Train";
export const CALM_WIDGET = "Calm";
export const WATER_ACTION = "WATER_250";
export const GLASS_ML = 250;

/** Everything the widgets show that isn't a habit list or money. */
export interface GameSnapshot {
	date: string;
	signedIn: boolean;
	level: number;
	stage: string;
	stageId: StageId;
	character?: CharacterId;
	into: number;
	need: number;
	streak: number;
	/** Workout minutes, the last seven days, today last. */
	week: number[];
	workouts: number;
	water: number;
	/** 0 until it's known. */
	waterGoal: number;
	calm: number;
}

interface Size {
	width: number;
	height: number;
}

const DISPLAY = "BloomSans-Display";
const BOLD = "BloomSans-Bold";
const TEXT = "BloomSans-Medium";
const open = (path: string) => ({ clickAction: "OPEN_URI", clickActionData: { uri: `lifesync://${path}` } }) as const;
const fill = { width: "match_parent", height: "match_parent" } as const;
const ROUND = 24;
/** Readable on `c`. */
const inkOn = (c: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
	return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#10152B" : "#FFFFFF";
};

/** A picture with the words on top of it. */
function Scene({ size, image, shade, to, children }: { size: Size; image: number; shade: "top" | "bottom" | "left"; to: string; children: ReactNode }) {
	const { width, height } = size;
	return (
		<OverlapWidget {...open(to)} style={{ ...fill, borderRadius: ROUND, overflow: "hidden", backgroundColor: "#0B1230" }}>
			<ImageWidget image={image} imageWidth={Math.round(width)} imageHeight={Math.round(height)} resizeMode="cover" radius={ROUND} />
			<SvgWidget svg={shadeSvg(Math.round(width), Math.round(height), shade)} style={{ width: Math.round(width), height: Math.round(height) }} />
			{children}
		</OverlapWidget>
	);
}

const toGo = (habits: WidgetHabit[]) => habits.filter((h) => h.done < h.target).length;

export function YouWidget({ game, habits, size }: { game: GameSnapshot; habits: WidgetHabit[]; size: Size }) {
	const left = toGo(habits);
	const figure = Math.round(size.height * 0.96);
	// Whole numbers: the renderer drops the fraction of a flex weight.
	const share = Math.round(100 * Math.max(0.03, Math.min(1, game.need ? game.into / game.need : 0)));
	return (
		<Scene size={size} image={SCENES[dayPart(new Date().getHours())]} shade="left" to="profile">
			<FlexWidget style={{ ...fill, flexDirection: "row", justifyContent: "flex-end", alignItems: "flex-end" }}>
				<ImageWidget image={characterById(game.character).art[game.stageId] as number} imageWidth={Math.round((figure * 832) / 1024)} imageHeight={figure} resizeMode="contain" />
			</FlexWidget>
			<FlexWidget style={{ ...fill, padding: 16, justifyContent: "space-between" }}>
				<FlexWidget>
					<TextWidget text={!game.signedIn ? "Open LifeSync" : habits.length === 0 ? "A free day" : left ? `${left} to go` : "All in bloom"} style={{ fontSize: 25, fontFamily: DISPLAY, color: "#FFFFFF" }} />
					<FlexWidget style={{ flexDirection: "row", alignItems: "center", marginTop: 5 }}>
						<SvgWidget svg={flameSvg} style={{ width: 20, height: 20 }} />
						<TextWidget text={`${game.streak} ${game.streak === 1 ? "day" : "days"}`} style={{ fontSize: 15, fontFamily: BOLD, color: "#FFFFFF", marginLeft: 5 }} />
					</FlexWidget>
				</FlexWidget>
				<FlexWidget>
					<TextWidget text={`Level ${game.level}, ${game.stage}`} style={{ fontSize: 14, fontFamily: BOLD, color: "#FFFFFF" }} />
					<FlexWidget style={{ flexDirection: "row", width: Math.round(size.width * 0.5), height: 8, borderRadius: 4, marginTop: 6, backgroundColor: "rgba(255, 255, 255, 0.3)" }}>
						<FlexWidget style={{ flex: share, height: 8, borderRadius: 4, backgroundColor: "#FFD36B" }} />
						{share < 100 && <FlexWidget style={{ flex: 100 - share, height: 8 }} />}
					</FlexWidget>
				</FlexWidget>
			</FlexWidget>
		</Scene>
	);
}

/** A plain ground in the theme's colours. */
function Ground({ colors, to, children, pad = 14 }: { colors: WidgetColors; to: string; children: ReactNode; pad?: number }) {
	const C = resolveColors(colors);
	return (
		<FlexWidget {...open(to)} style={{ ...fill, backgroundColor: C.bg, borderRadius: ROUND, padding: pad }}>
			{children}
		</FlexWidget>
	);
}

export function LotusWidget({ habits, signedIn, colors, size }: { habits: WidgetHabit[]; signedIn: boolean; colors: WidgetColors; size: Size }) {
	const C = resolveColors(colors);
	const left = toGo(habits);
	const w = Math.min(size.width - 20, (size.height - 74) / 0.6);
	return (
		<Ground colors={colors} to="" pad={10}>
			<FlexWidget style={{ ...fill, alignItems: "center", justifyContent: "center" }}>
				<SvgWidget svg={lotusSvg(habits, C.bg, C.track)} style={{ width: Math.round(w), height: Math.round(w * 0.6) }} />
				<TextWidget text={!signedIn ? "Open LifeSync" : habits.length === 0 ? "A free day" : left ? `${left} to go` : "Full bloom"} style={{ fontSize: 19, fontFamily: DISPLAY, color: C.text, marginTop: 8 }} />
				{habits.length > 0 && <TextWidget text={`${habits.length - left} of ${habits.length} open`} style={{ fontSize: 13, fontFamily: TEXT, color: C.muted, marginTop: 1 }} />}
			</FlexWidget>
		</Ground>
	);
}

export function WaterWidget({ game, colors, size }: { game: GameSnapshot; colors: WidgetColors; size: Size }) {
	const C = resolveColors(colors);
	const h = Math.min(size.height - 32, 150);
	const goal = game.waterGoal || 2500;
	const full = game.water >= goal;
	return (
		<Ground colors={colors} to="workout?open=food">
			<FlexWidget style={{ ...fill, flexDirection: "row", alignItems: "center" }}>
				<FlexWidget clickAction={WATER_ACTION}>
					<SvgWidget svg={glassSvg(game.water / goal, inkOn(C.bg) === "#FFFFFF" ? "#C9D6F2" : "#14182C")} style={{ width: Math.round((h * 104) / 174), height: Math.round(h) }} />
				</FlexWidget>
				<FlexWidget style={{ flex: 1, height: "match_parent", marginLeft: 12, justifyContent: "space-between" }}>
					<FlexWidget>
						<TextWidget text={game.water >= 1000 ? `${(game.water / 1000).toFixed(game.water % 1000 ? 2 : 0).replace(/0$/, "")} L` : `${game.water} ml`} maxLines={1} style={{ fontSize: 20, fontFamily: DISPLAY, color: C.text }} />
						<TextWidget text={full ? "Glass is full" : `of ${(goal / 1000).toFixed(1)} L`} maxLines={1} style={{ fontSize: 13, fontFamily: TEXT, color: C.muted, marginTop: 1 }} />
					</FlexWidget>
					<FlexWidget clickAction={WATER_ACTION} style={{ width: "match_parent", height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#38A3D8" }}>
						<TextWidget text={`+${GLASS_ML}`} style={{ fontSize: 15, fontFamily: BOLD, color: "#06202E" }} />
					</FlexWidget>
				</FlexWidget>
			</FlexWidget>
		</Ground>
	);
}

export function TrainWidget({ game, colors, size }: { game: GameSnapshot; colors: WidgetColors; size: Size }) {
	const C = resolveColors(colors);
	const minutes = game.week.reduce((a, b) => a + b, 0);
	const w = Math.min(size.width - 28, (size.height - 88) * 2.5);
	const today = new Date().getDay();
	return (
		<Ground colors={colors} to="workout?open=train">
			<FlexWidget style={{ ...fill, justifyContent: "space-between" }}>
				<FlexWidget>
					<TextWidget text={game.workouts ? `${game.workouts} ${game.workouts === 1 ? "workout" : "workouts"}` : "Ready when you are"} maxLines={1} style={{ fontSize: 18, fontFamily: DISPLAY, color: C.text }} />
					<TextWidget text={game.workouts ? `${minutes} minutes in 7 days` : "Nothing yet in 7 days"} maxLines={1} style={{ fontSize: 13, fontFamily: TEXT, color: C.muted, marginTop: 1 }} />
				</FlexWidget>
				<FlexWidget style={{ width: Math.round(w) }}>
					<SvgWidget svg={weekSvg(game.week, C.primary, C.track)} style={{ width: Math.round(w), height: Math.round(w * 0.4) }} />
					<FlexWidget style={{ flexDirection: "row", width: "match_parent", marginTop: 3 }}>
						{game.week.map((_, i) => (
							<FlexWidget key={i} style={{ flex: 1, alignItems: "center" }}>
								<TextWidget text={"SMTWTFS"[(today + 1 + i) % 7]} style={{ fontSize: 11, fontFamily: i === 6 ? BOLD : TEXT, color: i === 6 ? C.text : C.muted }} />
							</FlexWidget>
						))}
					</FlexWidget>
				</FlexWidget>
			</FlexWidget>
		</Ground>
	);
}

export function CalmWidget({ game, size }: { game: GameSnapshot; size: Size }) {
	return (
		<Scene size={size} image={SCENES.grove} shade="bottom" to="calm">
			<FlexWidget style={{ ...fill, padding: 14, justifyContent: "flex-end" }}>
				<TextWidget text={game.calm ? `${game.calm} quiet min` : "Breathe"} maxLines={1} style={{ fontSize: 19, fontFamily: DISPLAY, color: "#FFFFFF" }} />
				<TextWidget text={game.calm ? "Today, by the pond" : "The water is still"} maxLines={1} style={{ fontSize: 13, fontFamily: TEXT, color: "#FFFFFF", marginTop: 1 }} />
			</FlexWidget>
		</Scene>
	);
}

/** "Today's habits" in Bloom: rows without boxes, and the ring opens like a bud. */
export function BloomHabitsWidget({ habits, signedIn, colors }: { habits: WidgetHabit[]; signedIn: boolean; colors: WidgetColors }) {
	const C = resolveColors(colors);
	const left = toGo(habits);
	return (
		<Ground colors={colors} to="" pad={16}>
			<FlexWidget style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "match_parent" }}>
				<FlexWidget>
					<TextWidget text={!signedIn ? "Open LifeSync" : habits.length === 0 ? "A free day" : left ? `${left} to go` : "All in bloom"} style={{ fontSize: 21, fontFamily: DISPLAY, color: C.text }} />
					<TextWidget text={!signedIn ? "to sign in" : habits.length === 0 ? "Nothing planned" : `${habits.length - left} of ${habits.length} open`} style={{ fontSize: 13, fontFamily: TEXT, color: C.muted, marginTop: 1 }} />
				</FlexWidget>
				<SvgWidget svg={lotusSvg(habits, C.bg, C.track)} style={{ width: 84, height: 50 }} />
			</FlexWidget>
			{signedIn && habits.length > 0 && (
				<FlexWidget style={{ flex: 1, width: "match_parent", marginTop: 8 }}>
					<ListWidget style={fill}>
						{habits.map((h) => {
							const done = h.done >= h.target;
							const color = isHex(h.color) ? h.color : C.primary;
							return (
								<FlexWidget key={h.id} {...open("")} style={{ width: "match_parent", height: 48, flexDirection: "row", alignItems: "center" }}>
									<FlexWidget style={{ flex: 1 }}>
										<TextWidget text={h.name} maxLines={1} truncate="END" style={{ fontSize: 16, fontFamily: BOLD, color: done ? C.muted : C.text }} />
									</FlexWidget>
									{h.target > 1 && <TextWidget text={`${h.done}/${h.target}`} style={{ fontSize: 13, fontFamily: TEXT, color: C.muted, marginRight: 4 }} />}
									<FlexWidget
										clickAction={done ? "OPEN_APP" : HABIT_DONE_ACTION}
										clickActionData={{ habitId: h.id }}
										accessibilityLabel={done ? `${h.name}, done` : `Mark ${h.name} done`}
										style={{ width: 48, height: 48, alignItems: "flex-end", justifyContent: "center" }}
									>
										<SvgWidget svg={circleSvg(done ? color : blend(C.bg, color, 0.18), color, done ? inkOn(color) : null)} style={{ width: 32, height: 32 }} />
									</FlexWidget>
								</FlexWidget>
							);
						})}
					</ListWidget>
				</FlexWidget>
			)}
		</Ground>
	);
}

/** "Money" in Bloom: the pond, as high as what's left of the month's income. */
export function BloomMoneyWidget({ data, colors, size }: { data: FinanceSnapshot; colors: WidgetColors; size: Size }) {
	const C = resolveColors(colors);
	const money = (n: number) => `${data.currency}${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
	const left = data.monthIncome - data.monthSpent;
	const known = data.monthIncome > 0;
	const water = "#2F8F8A";
	return (
		<OverlapWidget {...open("finance")} style={{ ...fill, borderRadius: ROUND, overflow: "hidden", backgroundColor: C.bg }}>
			<FlexWidget style={{ ...fill, justifyContent: "flex-start" }}>
				<SvgWidget svg={pondSvg(known ? left / data.monthIncome : 0.35, blend(C.bg, water, 0.5), blend(C.bg, water, 0.34), C.bg)} style={{ width: Math.round(size.width), height: Math.round((size.width * 80) / 300) }} />
				<FlexWidget style={{ flex: 1, width: "match_parent", backgroundColor: blend(C.bg, water, 0.34) }} />
			</FlexWidget>
			<FlexWidget style={{ ...fill, padding: 16 }}>
				{!data.signedIn ? (
					<TextWidget text="Open LifeSync to sign in" style={{ fontSize: 16, fontFamily: BOLD, color: C.text }} />
				) : (
					<FlexWidget style={fill}>
						<TextWidget text={known ? (left >= 0 ? `${money(left)} left` : `${money(left)} over`) : `${money(data.monthSpent)} spent`} maxLines={1} style={{ fontSize: 24, fontFamily: DISPLAY, color: C.text }} />
						<TextWidget text={known ? `${money(data.monthSpent)} out, ${money(data.monthIncome)} in` : `in ${data.month}`} maxLines={1} style={{ fontSize: 13, fontFamily: TEXT, color: C.text, marginTop: 1 }} />
						<FlexWidget style={{ flex: 1, width: "match_parent", marginTop: 10 }}>
							{data.recent.length === 0 ? (
								<TextWidget text="Nothing noted yet" style={{ fontSize: 14, fontFamily: TEXT, color: C.text }} />
							) : (
								<ListWidget style={fill}>
									{data.recent.map((t) => (
										<FlexWidget key={t.id} {...open("finance")} style={{ flexDirection: "row", alignItems: "center", width: "match_parent", height: 44 }}>
											<FlexWidget style={{ flex: 1 }}>
												<TextWidget text={t.title} maxLines={1} truncate="END" style={{ fontSize: 15, fontFamily: BOLD, color: C.text }} />
												<TextWidget text={t.subtitle} maxLines={1} truncate="END" style={{ fontSize: 12, fontFamily: TEXT, color: C.text }} />
											</FlexWidget>
											<TextWidget text={`${t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}${money(t.amount)}`} style={{ fontSize: 15, fontFamily: BOLD, color: C.text, marginLeft: 8 }} />
										</FlexWidget>
									))}
								</ListWidget>
							)}
						</FlexWidget>
					</FlexWidget>
				)}
			</FlexWidget>
		</OverlapWidget>
	);
}
