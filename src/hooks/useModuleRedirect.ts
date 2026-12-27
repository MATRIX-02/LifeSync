import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useModuleStore } from "../context/moduleContext";
import type { ModuleType } from "../context/moduleContext";

/**
 * Sends a switched-off module's screen to the first one that's on. Only the
 * screen being looked at may do it: in Bloom all of them stay mounted, and two
 * redirects at once fail, because a replace gives the tab bar a new key that the
 * second one doesn't know ("REPLACE was not handled by any navigator").
 */
export function useModuleRedirect(module: ModuleType) {
	const router = useRouter();
	const focused = useIsFocused();
	const ready = useModuleStore((s) => s._hasHydrated);
	const off = useModuleStore((s) => !s.enabledModules.includes(module));
	useEffect(() => {
		if (!focused || !ready || !off) return;
		const { getFirstEnabledModule, getDefaultModuleRoute } = useModuleStore.getState();
		if (getFirstEnabledModule() !== module) router.replace(getDefaultModuleRoute() as any);
	}, [focused, module, off, ready, router]);
}
