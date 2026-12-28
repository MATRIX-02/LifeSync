# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run start          # Expo dev server
npm run android        # expo run:android (builds + installs a dev build)
npm run ios            # expo run:ios (Mac only)
npx tsc --noEmit       # the only static check in the repo
eas build -p android --profile preview   # APK; profiles: development | preview | production
```

**There is no test runner and no linter.** Don't claim tests pass; `tsc --noEmit` is the whole verification story. It currently reports 6 pre-existing errors — capture a baseline before editing so you can tell yours apart from the noise.

**Expo Go will not run this app.** Two custom config plugins (`plugins/withSmsPermission.js`, `plugins/withNotificationListener.js`) plus native modules (`react-native-android-notification-listener`, `react-native-get-sms-android`, `react-native-sound-level`) require a dev build. `android/` and `ios/` are prebuild output and gitignored.

## Entry point and dead code

`package.json` sets `main: index.js` (which loads `expo-router/entry`), so **routing is file-based under `app/`**.

Two route-naming traps in `app/(tabs)/`:
- **`two.tsx` is the Settings screen** (`export default function SettingsScreen`), not a second tab.
- `(tabs)/_layout.tsx` renders a **`Stack`** with a custom drawer (`SharedDrawer`) in Classic, and `Tabs` with `WorldBar` in Bloom.

**The page the app starts on** is chosen in `app/+native-intent.ts`, before anything is drawn: a link's own page, Money for a tapped payment, otherwise the first module in the user's order. Don't start on Habits and `replace` afterwards - that shows a glimpse of the wrong screen. `usePathname` still says "/" on the first renders, so don't decide anything from it at launch.

Screens are large and self-contained; feature UI is often inline rather than extracted.

- **Habit create and edit share one form:** `src/components/habits/HabitFormModal.tsx`, rendered by `app/(tabs)/index.tsx` (create) and `app/(tabs)/statistics.tsx` (edit). The modal only collects values; each screen does its own persistence and reminder scheduling.
- **Styles:** big files import `createStyles` from a sibling `*.styles.ts`. Screen styles live in `src/styles/`, because any file under `app/` becomes a route.
- **Split Wise** lives in `src/components/finance/splitwise/` (one file per view/modal). All writes go through `mutateGroup()` in `src/services/splitwiseService.ts` (re-read, edit, compare-and-swap on `updated_at`); pure maths (balances, debts, splits, CSV, charts) is in `splitwiseMath.ts`. "Friends" are hidden one-to-one groups (`settings.kind = "friend"`). Setup SQL: `docs/SPLIT_WISE_SETUP.md`.

## State: `*StoreDB` vs legacy stores

Zustand throughout, but in two generations:

| Store | Reality |
|---|---|
| `habitStoreDB.ts` | Genuinely database-first — every operation hits Supabase directly |
| `financeStoreDB/` | Genuinely database-first — every mutator is `async` and writes to Supabase. Its `types.ts` re-exports `src/types/finance.ts`; do not fork a local copy, the divergence silently dropped fields |
| `workoutStoreDB/` | Database-first workout store |

The legacy AsyncStorage stores (`habitStore.ts`, `workoutStore.ts`, `financeStore.ts`) have been deleted.

**Watch for shadowed modules.** `src/context/financeStoreDB.ts` (a shim) sat next to `src/context/financeStoreDB/` (a complete database-first store) for a long time. Metro resolves `"./financeStoreDB"` to the **file**, not the directory, so the real store was dead code and the whole Money Hub silently ran on the legacy AsyncStorage store. The shim has been deleted. If you add a `*StoreDB.ts` alongside a `*StoreDB/`, you will reintroduce this (it happened again with `studyStoreDB`).

`useSyncManager` (mounted in the root layout) calls `store.initialize(userId)` for habits/workouts/finance on auth, and `src/services/syncService.ts` provides explicit `syncXToCloud` / `fetchXFromCloud` plus auto-sync on a user-set interval.

## Supabase persistence — the sharp edge

Schema lives **remotely only**. `.env.local` holds just `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`; the anon key goes through PostgREST, which exposes **no DDL**. There are no migration files in the repo: schema changes are written and run by hand in the Supabase dashboard SQL editor. `scripts/schema-audit.sql` / `scripts/check-schema.mjs` report what the live schema actually has.

Two consequences that will bite:

**1. An unknown column hard-fails the whole write.** Stores convert camelCase → snake_case and spread leftover fields straight into an insert/update. Adding any field to the `Habit` type therefore adds a column to the payload, and PostgREST rejects the entire request with a schema-cache error. Adding a field to a persisted type **requires adding the column in Supabase first**, or you break creation and editing.

**2. `Habit.frequency` is flattened, not stored as JSON.** It is destructured into `frequency_type` / `frequency_value` / `frequency_second_value` / `frequency_days` / `frequency_start_time` / `frequency_end_time` / `frequency_interval_minutes` and rebuilt on read, at **four separate sites**:

- `src/context/habitStoreDB.ts` — `dbHabitToHabit` (read) and `habitToDbHabit` (write)
- `src/services/syncService.ts` — the `user_habits` upsert (write) and `fetchHabitsFromCloud` (read)

Miss one and the field is silently dropped on save or lost on cloud restore. Anything not listed in these mappers does not persist, regardless of what the TypeScript type says.

**3. `jsonb` columns take arrays, not strings.** `savings_goals.contributions`, `finance_debts.payments` and `split_groups.members` / `expenses` / `settlements` / `settings` / `activity` are all `jsonb`. `JSON.stringify`-ing them double-encodes — a JSON *string* lands inside the jsonb column instead of an array. Pass the array through. The read paths tolerate both (`typeof x === "string" ? JSON.parse(x) : x`), which is what let this go unnoticed.

**4. Transaction closing balances are server-computed.** `finance_transactions.account_balance_after` / `to_account_balance_after` / `total_balance_after` are maintained by a deferred trigger (`docs/FINANCE_CLOSING_BALANCE.md`). Every write path must pass rows through `stripServerBalances()` - writing back a stale local copy overwrites the correct values and nothing re-fires to fix them. The Transactions tab pages straight from Supabase (`TransactionList.tsx`, 50 rows per page, filters server-side) rather than filtering the store's full copy.

**5. Budgets and Bills are per month.** `finance_monthly_reports` (one row per user per month, `docs/FINANCE_MONTHLY_REPORTS.md`) freezes each month's budget limits. Spent is always recomputed from transactions. `useMonthlyReports` must not save before the stored reports have loaded, or it overwrites past months' frozen limits with today's budgets.

**6. Savings goal money moves are transactions.** `contributeToGoal` / `withdrawFromGoal` call the `finance_goal_move` RPC (`scripts/finance-savings-goal-transfers.sql`), which updates the goal, inserts a `type: "transfer"`, `category: "savings_goal"`, no `toAccountId` row and shifts the balance atomically. **A withdrawal is stored with a negative amount**, so `_finance_effect` moves money back into the account; display code must use `Math.abs` and treat `amount < 0` as inflow. Never set an account `balance` directly for money movement - it shifts every stored closing balance.

## Notifications

`src/services/notificationService.ts` is a single static class serving **every** module — habits, bills, water, pomodoro, fasting. Each notification carries a `data.type` discriminator (`habit_reminder`, `bill_reminder`, `water_reminder`, …).

Because all modules share one queue, **never call `cancelAllNotifications()`** outside an explicit user "clear everything" action. Cancel by filtering on the `data` payload instead — `cancelHabitNotifications(habitId)`, `cancelAllHabitNotifications()`, `cancelBillReminder(billId)`, and friends. Only habit reminders are rescheduled on launch, so a blanket cancel permanently destroys every other module's reminders.

`scheduleHabitReminders(habit)` is frequency-aware: `specific_days` produces one WEEKLY trigger per day, `times_per_day` expands a start/end/interval window into N DAILY triggers, everything else gets a single DAILY trigger. Notification ids are deliberately **not** persisted — cancellation matches on the payload.

Android channels (`habit-reminders`, `hydration-reminders`, `pomodoro-timer`, `fasting-timer`, `default`) are created in `requestPermissions()` and per-feature schedulers.

**Tones.** Bundled tones live in `assets/sounds/notifications/`, are listed in `app.json` (expo-notifications `sounds`) and catalogued in `src/constants/notificationSounds.ts`; adding one needs all three plus a new native build. Android freezes a channel's sound at creation, so `NotificationService.resolveHabitSound` creates one channel per tone (`habit-reminders-<id>`, `alarms-v2-<id>`) on first use. A habit's `reminderSound` / `alarmSound` override the per-device defaults in `soundPrefsStore`; `"system"` uses the base channel, whose tone the user changes in Android's settings. Changing a default reschedules every habit. The garden tones (`garden: true`, offered in Bloom) are made by `scripts/generate-garden-tones.mjs`; a changed one needs a new id. Hearing a tone goes through `useTonePreview`, which only plays it (`TonePlayer.kt`, at the notification or alarm volume): never send a notification for that.

**Look.** Every notification goes through `dress(plain, look)` in `notificationLook.ts`: Classic gets the plain words, Bloom the wording, colour and painting in `LOOKS` (a habit uses its own painting from the scroll). A new notification needs a look, and its Classic text must stay as it is. `notificationArt.ts` cuts the paintings to files once; raise `VERSION` there when a crop changes.

**Native part** (`modules/lifesync-notifications/`, Android). `PaintedNotificationsService` replaces expo-notifications' own receiver in the manifest to add the picture, also to pushes with the app closed. Check it after upgrading expo-notifications. An installed build names its images `assets_places_glass` instead of giving a file, so anything that reads image files must be tried in a release build.

**Today card** (`dayCard.ts`, Bloom, Android): one soundless notification that stays all day (default importance: anything lower is folded away under "Silent", and re-posting it unchanged folds it shut) drawn whole by `DayCard.kt`: the next habit and two buttons that say what they do ("Mark as done" / "Add one", "Skip for now"). Keep it that plain: tappable pictures without words were tried and nobody knew what a tap did. Swiping it away hides it until tomorrow (`DayAwayReceiver`; a restarted phone also loses it, and then it comes back). Its layouts may only use views RemoteViews allows; with any other (`Space`, `View`) Android drops the card silently (look for `NotifContentInflater` in logcat). It and the evening look back are built from the widgets' habit snapshot, so they work with the app closed; the next two days are planned ahead under `day-<date>` / `evening-<date>`. Call `refreshDay()` after anything that changes that snapshot, and tick from outside the app through `tickEverywhere`. On reminders `Card.kt` draws the lotus and "5 to go" at the moment of delivery from what `setDays` left, on every look with `petals`; its flower must match `LotusBloom.tsx`.

**Today card on iPhone** (`modules/lifesync-day`, `onIphone` in `dayCard.ts`): a Live Activity with the same words and buttons. iPhone ends it after 8 hours and only takes a new one while the app is open, so opening the app after 4 hours renews it. Buttons need iOS 17: `DayPress.swift` runs inside the app, started unseen, and hands the press to `listenForDayPresses` (`index.js`). `plugins/withDayActivity.js` adds the Swift to the extension and to the app; it must be listed before `expo-live-activity`. The extension can't read the app's files: its pictures are `assets/liveActivity/`, made by `scripts/generate-day-thumbs.mjs` (rerun when a painting changes). Compiles on GitHub (3.1.0); not yet tried on a phone.

**iPhone alarms** (`HabitAlarms.swift` in `modules/lifesync-day`): a habit with `alarmEnabled` rings through AlarmKit from iOS 26, also in Silent mode, and its notification is then silent. Before iOS 26, or without permission, it is a notification with the alarm tone. A picture on an iPhone notification needs `uri` and `typeHint`; `url` and `type` are Android's.

**What the user chose** (Settings > Reminders: types, tone, picture, snooze, times) is in `notifyPrefsStore`. Read it with `notifyPrefs()`, which gives Classic its old behaviour, and change it with `changeNotifyPrefs()`, which plans everything again: a planned notification keeps the words and picture it was planned with.

**Beside the camera.** `showLive` / `hideLive` (`liveActivity.ts`) show what is running now (workout and rest, fast, update download): a Live Update on Android 16+, a Live Activity on iPhone (`expo-live-activity`, only `require`d on iOS), a quiet notification on older Androids. Its buttons reach `onLivePress` only while the app runs, and must do exactly what the page does. Android hides the chip while the app counts as on screen, which can include a home screen with the habits widget. iPhone ends one after 8 hours, so longer fasts don't show there.

**Asking on iPhone.** iPhone shows its permission question once, so it waits for the first reminder (`mayAsk` in `app/_layout.tsx`, `askOnIphone` in the service). Don't call `requestPermissions()` at launch or sign-in there. Android is asked when the app opens.

**`Habit.ringtoneEnabled` is inert**: it is saved, but nothing reads it. `alarmEnabled` picks the alarm tone and channel (`resolveHabitSound`).

## Conventions

- **Use the custom Alert**: `import { Alert } from "@/src/components/CustomAlert"` — never React Native's `Alert`. Same `.alert(title, message, buttons)` shape plus `.success/.error/.warning`. Requires `AlertProvider`, mounted in the root layout. Several recent commits exist purely to migrate stragglers.
- **Theming**: `const theme = useColors()` returns the full palette; screens build styles via a module-level `const createStyles = (theme: Theme) => StyleSheet.create({...})`. Don't hardcode colors.
- **Motion**: springs and easing come from `src/utils/motion.ts` (`springs.smooth` critically damped default, `springs.momentum` only after a flick, `easeOut`, `project`, `rubberband`). Side drawers use `springDrawer()` + `DrawerScrim`; press feedback uses `PressableScale`. Don't add fixed-duration `Animated.timing` for anything the user can grab.
- **Vibration**: `tick(ms)` in `src/utils/haptic.ts`. iPhone uses `expo-haptics`, which `package.json` leaves out of Android on purpose (it would change the fingerprint).
- **Path alias**: `@/*` maps to the repo root (`@/src/...`).
- **Formatting**: tabs, not spaces. There is no prettier config or dependency — running prettier with defaults will reformat entire files and bury your diff. If you must format, restrict it to `--use-tabs` on the exact files you touched.
- **Feature gating**: `useSubscriptionCheck()` (`src/components/PremiumFeatureGate.tsx`) supplies `canAddHabit(count)`, `canAddAccount`, etc. against plan limits from the DB, where `-1` means unlimited. `moduleContext.ts` separately lets users disable whole modules (`habits | workout | finance`).

## Two designs: Bloom and Classic

`gameStore.design` (per device; `null` until the one-time `DesignChooser` is answered) picks the design; `useIsBloom()` reads it. **Classic must keep looking exactly as it did**: put Bloom UI behind `useIsBloom()`, never edit the Classic branch to suit it.

- **XP is derived, never stored.** `src/services/game/xp.ts` is pure and recomputes level, streak and stats from habit logs, workouts and transactions, so history counts and undo takes XP back. The one stored part is `bank` (collected quests, XP of deleted habits), added with `bankXp` / `claimQuest` under a name that counts once (`quest:<day>:<id>`, `habit:<id>`); `bankedXp` is its sum.
- **Saved to the account:** `services/bloomSync.ts` joins the phone's bank, quests, character, 66 days, `readStore` and sittings with `bloom_progress`, `bloom_xp` and `calm_sittings` (`scripts/bloom-progress.sql`). A new thing to keep must be joinable in any order without counting twice (`join`). It uses `supabaseDirect`, not the write queue; without the tables all of it stays on the phone.
- **The look follows the account:** `services/lookSync.ts` saves design, theme, accent and text size to `bloom_progress.look` (`scripts/bloom-look.sql`). Only a phone that hasn't chosen a design takes it over; `DesignChooser` waits for `useLookKnown`.
- Changing a rule in `xp.ts` changes everyone's level.
- It needs **complete** history: `habit_logs` and `finance_transactions` load through `fetchAllRows` because Supabase returns at most 1,000 rows per request.
- `useGameProgress()` is the only way screens should read XP (one shared cached result).
- **Fonts:** `AppText` maps every `fontWeight` to a BloomSans file in Bloom, so screens keep using plain `fontWeight`. Bold text of 20+ gets the wide heading cut. BloomSans is a renamed cut of Mona Sans (the OFL reserves the name "Mona").
- **Characters:** `assets/characters/<look>-<stage>.webp` (832:1024, transparent, edges faded), catalogued in `src/constants/characters.ts`. All art is original; never add art from another app. Every picture is framed differently, so new art needs its head measured in `HEADS`, or small round portraits look zoomed. An entry with `owner` is a personal character, offered only to that account (`charactersFor`).
- **Reactions:** `reactionStore.ts` holds how the character feels: `joy`, `happy`, `calm`, `worry`, `sad`. XP going up or down reacts by itself (`useXpReactions` in `CharacterPeek`, mounted at the root); call `react(mood)` only for things XP can't tell, such as going over budget. Does nothing in Classic. `LivingCharacter` is the standing one (breathes, blinks, jumps, slumps): pass `stands` and an honest `active` (focused and scrolled into view, `useNear`), because `CharacterPeek` pops up whenever none is in view. The full-screen moments have their own.
- **Faces:** the expressions are painted patches over the same picture (`assets/characters/faces/`, catalogued in `characterFaces.ts`, which is generated). New or redrawn character art needs its faces redone with `scripts/character-faces/` (draw, jobs + paint, pack), or the old face lies over the new picture.
- **Visual language:** one petal per habit in that habit's colour (`LotusBloom`), leaf-shaped day cells, and the leaf shape only for progress. Everything else uses the theme and normal rounded corners, and must work in every theme.
- **Worlds:** Bloom is one place seen from different spots. `World` (`src/components/bloom/world/`) draws the scene, title and parallax; art is `assets/scenes/`, catalogued in `src/constants/scenes.ts`. Habits is a painted scroll of the day (`HabitScroll`), Settings a workshop, FitZone a hall with the body and slanted shapes, Money Hub a pond whose water level is what's left this month, You the summit. Give a new screen its own shape; don't reuse another module's.
- **Habits scroll:** each habit gets a painting (`placesFor` in `src/data/habitPlaces.ts`, matched by name, then icon). Unfinished ones show the moonlit copy; a tap lets the daylight one in from the flower. `assets/places/` is made by `scripts/generate-habit-places.mjs`, which bakes in the hill edge, the shade behind the name and the crop (`FOCUS`); its sizes must match `HILL` and `RATIO` in `HabitScroll.tsx`.
- **Navigation:** the bar has the enabled modules in the user's order, the lotus "+" in the middle, and You; Calm joins when the number of modules is even, so both sides stay equal (`WorldBar`). A module shows at most three `Sections`; everything else is a page with `PageHeader` and back, opened from `Doors` rows that say what's waiting there. Food and Plan hold their open page in the route file (`part` / `onPart`) so Android back works. Adding belongs to the lotus button, not a second "+". It opens into painted petals (`lotusOf` in `WorldBar`): what you log at the back, what you sit down to (Breathe, Read, Water) in front. Something new to do gets a petal there, not a tools page.
- **Going back inside a page:** import `BackHandler` from `@/src/utils/back`, never from React Native (it does nothing on iPhone). On iPhone the same handlers answer `EdgeSwipe`, a swipe from the left edge, wrapped around the Bloom tabs.
- **Page changes:** expo-router's `useFocusEffect`, `useNavigation`, `useLocalSearchParams` and `usePathname` re-render their component on every page change. In a tab screen, use `useFocusEffect` from `@react-navigation/native` and keep the others in small components of their own, or switching tabs stutters.
- **Sheets and dialogs:** a bottom sheet is a `SheetModal` styled through `useSheetStyles` (`bloom/sheet.tsx`), which leaves Classic untouched. Creating a habit draws `bloom/habits/HabitForm`, adding money `bloom/money/MoneyForm`; the Classic forms beside them keep the logic. Text on a `theme.primary` button is `labelOn` (`utils/color.ts`).
- **Settings:** `two.tsx` does the work for both designs and draws `bloom/settings/` in Bloom: a workshop with a lantern per topic, lit when it's on, each row saying how things stand. A new setting goes on the page it belongs to and into `ENTRIES` in `SearchPage.tsx`. Reminders shows the phone's real permission; the Push, Sound and Vibration switches in Classic are not connected to anything.
- **No boxes:** shared screens keep their Classic styles and pass them through `useOpenStyles(styles, theme, { open, row, hide })` (`bloom/open.tsx`), which strips the cards in Bloom only.
- **Moments:** `useMoments().show()` plays the full-screen animations (full bloom, workout, income, over / near budget). Money ones are decided by `judgeSpend` in `services/game/money.ts`. Show one only after the row is confirmed saved: `addTransaction` and `finishWorkout` log failures without throwing.
- **Quests, shields, 66 days:** `services/game/quests.ts` picks three quests a day from the date and enabled modules; collected XP goes to `bankedXp`. Shields and the journey are derived from history. `XpGuide` prints the numbers from the rules, so change the rule, not the text.
- **66 days** (`bloom/journey/`): a climb from the pond to the temple. `climb.ts` holds the path, places and marks, `ClimbMap` draws it (daylight up to where you are) for the stretch on You and for `ClimbPage`. The painting is `climb-1…4.webp`, joined from four scenes by `scripts/generate-climb.mjs`; `RISE` must match it. To look at another day, pass other `days`; don't start a journey on a real account.
- **Presets:** `src/data/habitPresets.ts` (our own wording). **Body:** `bloom/body/BodyModel.tsx`, rendered from the same 3D figure as the exercises; Classic keeps `MuscleBodyMap`.
- Android ignores `skewX`: draw slanted shapes as SVG paths.
- **3D exercises** (both designs): 680 animations by TalktoFit plus gym3d machines, both MIT; keep `scripts/exercise3d/LICENSE.txt` and the credit line in `ExerciseDetailSheet`. They're packed into `assets/exercise3d/*.pack` by `scripts/exercise3d/` and play offline. `pack` is an asset extension in `metro.config.js`.
- **Workout in progress:** `ActiveWorkoutScreen` keeps all the logic (rest, stopwatch, sets) and draws `bloom/train/BloomWorkout` in Bloom, its own page in Classic. Slanted shapes come from `bloom/train/slant.tsx`; the exercise list (`ExercisePicker`) and the kit sheets (`KitSheets`) are shared with the Train page. `CustomAlert` shows `BloomAlert` in Bloom.
- **Food:** `NutriPlan` draws `bloom/food/` (a table: glass, bowl) in Bloom; its Classic branch is separate.
- **Calm** (`app/(tabs)/calm.tsx`, `bloom/calm/`, `src/data/calm.ts`): sittings are in `calmStore` and saved by `bloomSync`. Leaving a sitting must stop its sound and keep its minutes. Sounds come from `scripts/generate-calm-sounds.mjs`. Quiet minutes give XP but don't count for the streak or leagues.
- **Read** (`app/(tabs)/read.tsx`, `bloom/read/`, `src/data/reads.ts`): a pile of books, each a short read that ends in a habit (`bloomUiStore.seed` opens it in the habit form). The words are our own; never copy a book's text or another app's summaries. Progress is in `readStore` and saved by `bloomSync`.
- **Icon and opening** (both designs): the mark is `src/constants/logoMark.json`, one white three-petal shape on a plain ground. `scripts/generate-bloom-icons.mjs` makes the icons from it (Lotus, Blossom, Paper); `generate-icons.py` only the older leaf ones. iPhone also gets a dark and a tinted version of each (`app-icons/ios/`); `fingerprint.config.js` leaves these out of the fingerprint. Tapping the icon plays `plugins/withAnimatedSplash.js` (Android 12+, native, needs a new build), then `OpeningScreen` opens the petals onto the app. It moves transforms only, because the first screen is still mounting; `SplashScreen.hideAsync()` waits until it is drawn.
- **Switched-off modules:** `useModuleRedirect` sends their screen elsewhere, only when focused. Bloom keeps every tab mounted, and two redirects at once fail ("REPLACE was not handled").
- **Pull to reload** on iPhone is `PullLotus`, a drop from the notch or island, drawn by `World` in place of `RefreshControl` (which hides behind the camera). The lotus menu's petals fit their words with `fitFace` (`petalFace.tsx`): check any new label there.
- **Traps:** in a full-screen modal use `useKeyboardHeight` (not `KeyboardAvoidingView`), and move sheets with a transform (an entering animation keeps a stale height). `easeOut` in `motion.ts` is React Native's and crashes inside a Reanimated animation: use Reanimated's `Easing`. `PressableScale` puts `style` on an inner view, so `flex: 1` needs a wrapping `View`. `SafeAreaFrame` zeroes insets inside screens: use `useTopInset()`, or `clearOfNotch(gap)` in a full-screen modal. `fontFamily: undefined` in a style beats `AppText`'s font.
- **Leagues** (`docs/LEAGUES.md`, `scripts/leagues.sql`): the server works out points from saved activity; the app never sends a score. Entry points stay hidden while the SQL hasn't been run (`status: "unavailable"`). Call the functions through `supabaseDirect`, never the queued client.

## Home screen widgets (Android)

`src/widgets/`: Today's habits and Money (both designs), and You, Lotus, Water, Train, Calm (`bloom/`). Declared in `app.json` with a `previewImage`; a new one needs a native build.

- Drawings are SVG strings and need an explicit `width` / `height`, or they're fitted into a square. A `flex` weight is cut to a whole number, so use 0-100, not 0-1.
- `refreshGameWidgets` / `syncGame` in `widgetSync.ts` redraw them; taps with the app closed run in `widgetTaskHandler.tsx`.
- A widget opens the app with `lifesync://<tab>`. The router waits only 150 ms for the link, so `+native-intent.ts` asks again; test links with the app closed, in a release build.

## Home screen widgets (iPhone)

`modules/lifesync-day/widgets/HomeWidgets.swift` (Today and Money) lives in the same extension as the Today card. `scripts/ios-extras.mjs`, run after prebuild by `build-ios.yml`, puts it there, adds the alarm text to `Info.plist` and signs the unsigned build with the app group, so the tool that installs it knows to ask for one. It is not a config plugin because plugins count in Android's fingerprint. The app writes what they show with `saveIphoneWidgets` (`widgetSync.ts`) through `SharedStore.swift`. Compiles only on GitHub.

## Removed: Study Hub

The Study module was removed; its code is preserved on the `archive/study-hub` branch. Its Supabase tables (`study_*`, `flashcard*`, `revision_schedule`, `mock_tests`, `daily_plans`) still exist and still hold users' rows; "delete all cloud data" clears them. On launch the app cancels leftover study notifications and deletes the `study-reminders` channel.

## Releasing

Tag-driven: pushing to `main` releases nothing. `npm run release -- patch|minor|major` (on `main`, clean tree) bumps `expo.version` **and** `expo.android.versionCode` in `app.json`, creates `docs/releases/vX.Y.Z.md` for user-facing notes, commits and tags - without pushing. Pushing the `vX.Y.Z` tag runs `.github/workflows/release-apk.yml`, which builds a signed APK and publishes the GitHub Release. Full process, secrets and the no-Actions fallback: `docs/RELEASING.md`.

- `plugins/withFreshUpdatesResources.js` must stay: without it an incremental release build keeps an old asset list, and the app stops at launch on the first new font. Debug builds don't show it, so open the release APK once before publishing.
- The iPhone build stays on Xcode 26 (`build-ios.yml`): built with Xcode 27 the app closes at launch until Expo is upgraded to 58 or newer.
- Over-the-air updates: `node scripts/ota.mjs --message "..."`, never `eas update` itself (EAS refuses more than 1,000 files). Don't touch `scripts` in `package.json` between APKs: it changes the fingerprint and the update reaches nobody.
- **iPhone updates** go to `expo.ios.runtimeVersion` ("ios-1"), because the fingerprint differs between GitHub's Mac and this PC. After building an .ipa from a commit run `node scripts/ota.mjs --ios-built` and commit `ios-runtime.json`; `ota.mjs` skips iPhone when the native parts changed since. A native change needs the next name ("ios-2") and a new install.
- `useAutoUpdate` fetches and switches to over-the-air updates. It never switches on leaving the app (photo picker, Google sign-in and UPI leave it too), during a workout or after typing; a screen with something to lose calls `useHoldUpdate()`.
- Never build a release with the debug key - it can't install over existing installs. The workflow refuses to.
- Release notes are for users: plain language, grouped by module, no file paths.
- `EXPO_PUBLIC_*` values ship inside the APK. Never put a server secret in one.

## Setup docs

`docs/` covers the external integrations that can't be inferred from code — `SUPABASE_SETUP.md`, `RLS_SETUP_FIX.md`, `GOOGLE_OAUTH_*.md`, `RAZORPAY_PHONEPE_SETUP.md`, `TRANSACTION_DETECTION_SETUP.md`. `README.md` predates the multi-module rewrite and describes a habits-only app; treat it as historical.
