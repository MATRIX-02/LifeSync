import { NativeModule, requireOptionalNativeModule } from "expo";

/** What the Today card on iPhone shows (DayAttributes.swift). */
export interface DayCard {
	day: string;
	done: number;
	total: number;
	/** Empty when everything is done. */
	habitId: string;
	target: number;
	name: string;
	time: string;
	note: string;
	color: string;
	/** A picture in assets/liveActivity. */
	picture: string;
	/** When the day is over (ms). */
	until: number;
}

export interface DayPress {
	id: string;
	action: string;
	habitId: string;
	target: number;
	day: string;
}

declare class LifeSyncDay extends NativeModule<{ onPress: () => void }> {
	isAllowed(): boolean;
	isShown(): boolean;
	/** `fresh` puts up a new card; only works while the app is open. */
	show(card: DayCard, fresh: boolean): Promise<void>;
	hide(): Promise<void>;
	/** What the home screen widgets show, as JSON (HomeWidgets.swift). Missing in builds before 3.2. */
	setWidgets?(snapshot: string): boolean;
	/** Real alarms: iOS 26 and the person's permission. Asks the first time. */
	canRing?(): Promise<boolean>;
	setAlarm?(key: string, at: number, title: string, sound: string, color: string): Promise<boolean>;
	/** Every alarm whose key starts with this. */
	clearAlarms?(prefix: string): Promise<void>;
	/** Presses not handed out yet, also from while the app was closed. */
	takePresses(): DayPress[];
	/** Lets the phone put the app back to sleep. */
	answered(id: string): void;
}

/** iPhone only: null on Android and web. */
export default requireOptionalNativeModule<LifeSyncDay>("LifeSyncDay");
