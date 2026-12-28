import { NativeModule, requireOptionalNativeModule } from "expo";

export interface LiveOptions {
	id: string;
	channelId: string;
	title: string;
	text?: string;
	/** Counts down to this moment (ms), and past it. */
	endsAt?: number;
	/** Counts up from this moment (ms). */
	startedAt?: number;
	/** Out of 100, or out of all `parts` together. */
	progress?: number;
	/** The bar in pieces, such as the sets of each exercise. */
	parts?: number[];
	/** Up to three. */
	buttons?: { id: string; title: string }[];
	/** A few letters for beside the camera, when there is no clock to show. */
	chip?: string;
	/** Takes itself down at this moment (ms), in case the app isn't there to. */
	expiresAt?: number;
	url: string;
	color: string;
	art?: string;
}

declare class LifeSyncNotifications extends NativeModule<{ onLivePress: (press: { id: string; action: string }) => void }> {
	readonly packageName: string;
	/** Today's and the coming days' habits, drawn on notifications that ask for `petals`. */
	setDays(json: string): void;
	/** The day (YYYY-MM-DD) whose Today card was swiped away last, or "". */
	dayPutAway(): string;
	/** Forgets that swipe. */
	bringDayBack(): void;
	/** Pictures for pushes, by `data.type`: { art, tint, wide }. */
	setPushLooks(json: string): void;
	/** Plays a bundled tone (or, with null, the one set on the channel) without a notification. Settles when it ends or is stopped. */
	playTone(file: string | null, channelId: string, alarm: boolean): Promise<void>;
	stopTone(): Promise<void>;
	showLive(live: LiveOptions): Promise<void>;
	hideLive(id: string): Promise<void>;
}

/** Android only: null on iPhone and web. */
export default requireOptionalNativeModule<LifeSyncNotifications>("LifeSyncNotifications");
