import { useModuleStore } from "@/src/context/moduleContext";
import { NotificationService } from "@/src/services/notificationService";
import * as Notifications from "expo-notifications";
import { Linking } from "react-native";

/** Opened from the launcher: a link with no page in it, or the development build's own. */
const NO_PAGE = /^(lifesync:\/{0,3}|\/?|exp\+[^:]+:\/\/expo-development-client.*)$/;

/** Both of these take milliseconds; never hold the app up for them. */
const within = <T>(ms: number, work: Promise<T>) => Promise.race([work, new Promise<null>((done) => setTimeout(() => done(null), ms))]);

const orderLoaded = () => within(1000, new Promise<void>((done) => void useModuleStore.onFinishHydration(done)));

/** The router waits 150 ms for Android's link, which a cold start can miss, and then says there was none. */
const lateLink = () => within(1500, Linking.getInitialURL().catch(() => null));

/** Started by tapping a detected payment, which is reviewed in Money. */
function openedForPayment() {
	try {
		const last = Notifications.getLastNotificationResponse();
		return (
			last?.notification.request.content.data?.type === "detected_transaction" &&
			last.actionIdentifier !== NotificationService.DETECTED_ACTION_IGNORE
		);
	} catch {
		return false;
	}
}

/**
 * Picks the page the app starts on, before anything is drawn: the module at the
 * top of the user's order. Starting on Habits and moving on afterwards shows a
 * glimpse of the wrong screen.
 */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
	if (!initial || !NO_PAGE.test(path)) return path;
	const [link] = await Promise.all([lateLink(), orderLoaded()]);
	if (link && !NO_PAGE.test(link)) return link;
	if (openedForPayment()) return "/finance";
	return useModuleStore.getState().getDefaultModuleRoute().replace("/(tabs)", "") || "/";
}
