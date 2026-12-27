import type { SoundKind } from "@/src/constants/notificationSounds";
import type { ModuleType } from "@/src/context/moduleContext";
import type { QuotaSnapshot } from "@/src/services/insights/quota";
import type { SyncModule } from "@/src/services/syncService";

/** The pages behind Settings. */
export type SettingsPart = "look" | "modules" | "reminders" | "money" | "data" | "ai" | "tools" | "search";

/** The Settings screen (app/(tabs)/two.tsx) does the work; these pages only draw it. */
export interface SettingsProps {
	part: SettingsPart | null;
	onPart: (part: SettingsPart | null) => void;
	onBack: () => void;
	onModule: (module: ModuleType, enabled: boolean) => void;
	aiSms: boolean;
	onAiSms: (on: boolean) => void;
	onSound: (kind: SoundKind, id: string) => void;
	signedIn: boolean;
	onSignIn: () => void;
	syncedAt: { habits?: string; workouts?: string; finance?: string };
	syncing: SyncModule | null;
	restoring: SyncModule | null;
	onSync: (module: SyncModule) => void;
	onRestore: (module: SyncModule) => void;
	onDelete: () => void;
	autoSync: boolean;
	onAutoSync: () => void;
	interval: number;
	onInterval: (minutes: number) => void;
	quota: QuotaSnapshot | null;
	checkingQuota: boolean;
	onCheckQuota: () => void;
	/** Developer tools; empty for everyone but admins. */
	tools: { label: string; hint: string; icon: string; onPress: () => void }[];
}
