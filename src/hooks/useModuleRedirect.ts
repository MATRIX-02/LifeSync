import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { useModuleStore } from "../context/moduleContext";
import type { ModuleType } from "../context/moduleContext";

/**
 * Sends a switched-off module's screen to the first one that's on. Only the
 * screen being looked at may do it: in Bloom all of them stay mounted, and two
 * redirects at once fail, because a replace gives the tab bar a new key that the
 * second one doesn't know ("REPLACE was not handled by any navigator").
 *
 * It must not re-render the screen: this sits at the top of the biggest ones, and
 * redrawing it held up every switch. For the same reason useFocusEffect comes from
 * React Navigation: expo-router's own reads the navigation state and re-renders on
 * every page change.
 */
export function useModuleRedirect(module: ModuleType) {
	const router = useRouter();
	const ready = useModuleStore((s) => s._hasHydrated);
	const off = useModuleStore((s) => !s.enabledModules.includes(module));
	useFocusEffect(
		useCallback(() => {
			if (!ready || !off) return;
			const { getFirstEnabledModule, getDefaultModuleRoute } = useModuleStore.getState();
			if (getFirstEnabledModule() !== module) router.replace(getDefaultModuleRoute() as any);
		}, [module, off, ready, router]),
	);
}
