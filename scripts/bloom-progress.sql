-- Progress made in the Bloom design: extra XP, quests, the 66 days, the character,
-- reading and quiet minutes. Until now these lived only on the phone.
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- * Adds three new tables. Nothing that exists is changed or removed.
-- * Each person can only see and change their own rows.
-- * The app keeps a copy on the phone and brings the two together
--   (src/services/bloomSync.ts). What's on the phone now goes up the first time.

-- 1. One row per person.
create table if not exists public.bloom_progress (
	user_id uuid primary key references auth.users (id) on delete cascade,
	character text,
	character_at timestamptz,        -- when it was chosen: the latest choice wins
	seen_level integer,              -- highest level already celebrated
	journey_start integer,           -- first day of the 66, in days since 1970
	journeys integer not null default 0,
	journey_at timestamptz,
	readings jsonb not null default '{}'::jsonb,  -- {bookId: {page, at, finished}}
	reset_at timestamptz,            -- last "Delete all cloud data", so other phones let go of theirs too
	updated_at timestamptz not null default now()
);

-- 2. XP that can't be worked out from saved activity, one row for each thing that
--    earned it ("quest:20815:some", "habit:<id>"). The name makes it count once, however
--    many phones send it. "before" is what a phone had before this table existed.
create table if not exists public.bloom_xp (
	user_id uuid not null references auth.users (id) on delete cascade,
	source text not null check (char_length(source) between 1 and 200),
	xp numeric not null check (xp >= 0),
	created_at timestamptz not null default now(),
	primary key (user_id, source)
);

-- 3. Quiet minutes, one row per sitting.
create table if not exists public.calm_sittings (
	user_id uuid not null references auth.users (id) on delete cascade,
	ended_at timestamptz not null,
	minutes numeric not null check (minutes > 0),
	practice text not null,
	created_at timestamptz not null default now(),
	primary key (user_id, ended_at)
);

-- 4. Only your own rows.
alter table public.bloom_progress enable row level security;
alter table public.bloom_xp enable row level security;
alter table public.calm_sittings enable row level security;

drop policy if exists "Own bloom progress" on public.bloom_progress;
create policy "Own bloom progress" on public.bloom_progress for all to authenticated
	using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Own bloom xp" on public.bloom_xp;
create policy "Own bloom xp" on public.bloom_xp for all to authenticated
	using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Own calm sittings" on public.calm_sittings;
create policy "Own calm sittings" on public.calm_sittings for all to authenticated
	using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.bloom_progress, public.bloom_xp, public.calm_sittings from anon;
grant select, insert, update, delete on public.bloom_progress, public.bloom_xp, public.calm_sittings to authenticated;

-- Let the app see the new tables straight away.
notify pgrst, 'reload schema';
