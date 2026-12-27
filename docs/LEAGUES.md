# Weekly leagues

Opt-in groups of up to 30 players who compete for one week. Bloom design only.
There are eight tiers: Bronze, Silver, Gold, Platinum, Emerald, Diamond, Master
and Legend.

## Setup

Run `scripts/leagues.sql` once in the Supabase SQL editor. It is safe to
re-run. Until then the app hides every way into the league.

It creates `league_players`, `league_groups` and `league_members`, plus three
functions the app calls: `league_state`, `league_join` and `league_leave`. On
existing tables it only adds indexes and a `created_at` default (`habit_logs`,
`workout_sessions`).

## Rules

- A week runs Monday 00:00 UTC to the next Monday. Points start from zero.
- Points, worked out on the server from saved activity:
  - Habit: 20 per habit per day, or the share of it that was done. 200 a day at most.
  - Workout: 60, plus 1 a minute up to 60. Two a day at most.
  - Money tracked: 10 a day.
- An entry only counts if it was saved on the day it is for, or the day after.
  It counts in the week it was saved.
- A full group moves 5 up and 5 down. Smaller groups move fewer (a third up,
  a sixth down), and nobody moves when playing alone. Moving up takes points.
- With 60 active players or fewer, tiers share groups so nobody plays alone.

League points are not XP. XP counts all history and is worked out on the phone
(`src/services/game/xp.ts`).

## How it works

- There is no scheduled job. The first player to open the app after a week ends
  settles that week for their group (`_league_settle`).
- The tables have row-level security on and no policies, so the app can't read
  or write them directly. Players see each other's league name, character,
  stage, tier and points. User ids are never returned.
- The app calls the functions through `supabaseDirect`, so a join or leave made
  offline fails instead of being queued.
- Leaving hides the player at once and keeps their tier. "Delete all cloud
  data" erases the player completely.

A determined user could still insert fake habit rows for themselves, because
they own those rows. The daily limits cap what that is worth.

## Moderation

Names can't contain `@ . / \ : < >`, so no links or emails. To rename or remove
someone in the SQL editor:

```sql
update league_players set name = 'Player' where name = 'the name';
delete from league_players where name = 'the name';
```

Names aren't unique: check with a `select` first.

Code: `src/services/leagueService.ts`, `src/context/leagueStore.ts`,
`src/components/bloom/LeagueScreen.tsx`.
