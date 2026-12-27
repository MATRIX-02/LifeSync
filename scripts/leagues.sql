-- Weekly leagues (see docs/LEAGUES.md).
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- * Opt-in. Players see each other's league name, character, stage and points.
--   User ids, emails and activity never leave the server.
-- * Points are worked out here from saved activity; the app never sends a score.
-- * There is no scheduled job. The first player to open the league after a week
--   ends settles that week for their group.

-- 1. Tables. Row-level security is on with no policies, so nothing can be read
--    or written directly: only the functions below touch them.
create table if not exists public.league_players (
	user_id uuid primary key references auth.users (id) on delete cascade,
	name text not null check (char_length(name) between 2 and 20),
	look text not null default 'm03',
	stage smallint not null default 1 check (stage between 1 and 4),
	tier smallint not null default 0 check (tier between 0 and 7),
	tz text not null default 'UTC',
	active boolean not null default true,
	joined_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create table if not exists public.league_groups (
	id uuid primary key default gen_random_uuid(),
	week date not null,              -- the Monday it starts on, UTC
	tier smallint not null,
	created_at timestamptz not null default now(),
	settled_at timestamptz
);
create index if not exists league_groups_week_idx on public.league_groups (week);

create table if not exists public.league_members (
	week date not null,
	user_id uuid not null references public.league_players (user_id) on delete cascade,
	group_id uuid not null references public.league_groups (id) on delete cascade,
	joined_at timestamptz not null default now(),
	-- Filled in when the week is settled.
	points integer,
	place smallint,
	group_size smallint,
	outcome text check (outcome in ('up', 'stay', 'down')),
	tier_after smallint,
	primary key (week, user_id)
);
create index if not exists league_members_group_idx on public.league_members (group_id);

alter table public.league_players enable row level security;
alter table public.league_groups enable row level security;
alter table public.league_members enable row level security;
revoke all on public.league_players, public.league_groups, public.league_members from anon, authenticated;

-- 2. Points need to know when each entry was saved, and quick lookups.
alter table public.habit_logs alter column created_at set default now();
alter table public.workout_sessions alter column created_at set default now();
create index if not exists habit_logs_user_created_idx on public.habit_logs (user_id, created_at);
create index if not exists workout_sessions_user_created_idx on public.workout_sessions (user_id, created_at);
create index if not exists finance_transactions_user_created_idx on public.finance_transactions (user_id, created_at);

-- 3. Points for some players in one week.
--    An entry counts in the week it was saved, and only if it was saved on the
--    day it is for or the day after. Filling in last month earns nothing here.
create or replace function public._league_points(p_week date, p_users uuid[])
returns table (user_id uuid, points integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
	with p as (
		select lp.user_id, lp.tz,
			p_week::timestamp at time zone 'UTC' as starts,
			(p_week + 7)::timestamp at time zone 'UTC' as ends
		from league_players lp
		where lp.user_id = any (p_users)
	),
	habit_days as (
		-- 20 per habit per day, or the share of it that got done.
		select p.user_id, d.day,
			20 * least(1.0, count(*)::numeric / greatest(1, max(t.target))) as pts
		from p
		join habit_logs l on l.user_id = p.user_id and l.created_at >= p.starts and l.created_at < p.ends
		cross join lateral (
			select (l."timestamp" at time zone p.tz)::date as day,
				(l.created_at at time zone p.tz)::date as saved
		) d
		left join user_habits h on h.id::text = l.habit_id::text and h.user_id = p.user_id
		cross join lateral (
			select coalesce(
				case when jsonb_typeof(h.frequency #> '{perDay,times}') = 'array'
					then nullif(jsonb_array_length(h.frequency #> '{perDay,times}'), 0) end,
				case when jsonb_typeof(h.frequency #> '{perDay,target}') = 'number'
					then (h.frequency #>> '{perDay,target}')::numeric end,
				1
			) as target
		) t
		where d.saved - d.day between 0 and 1
		group by p.user_id, d.day, l.habit_id
	),
	habits as (
		-- At most ten habits' worth a day, so extra habits can't buy a place.
		select x.user_id, sum(least(200, x.pts)) as pts
		from (select hd.user_id, hd.day, sum(hd.pts) as pts from habit_days hd group by 1, 2) x
		group by 1
	),
	workouts as (
		-- 60 plus a point a minute (up to 60), twice a day at most.
		select x.user_id, sum(60 + least(60, greatest(0, x.duration))) as pts
		from (
			select p.user_id, coalesce(w.duration, 0) as duration,
				row_number() over (partition by p.user_id, d.day order by w.created_at) as n
			from p
			join workout_sessions w on w.user_id = p.user_id and w.created_at >= p.starts and w.created_at < p.ends
			cross join lateral (
				select (w.date at time zone p.tz)::date as day,
					(w.created_at at time zone p.tz)::date as saved
			) d
			where w.is_completed is not false and d.saved - d.day between 0 and 1
		) x
		where x.n <= 2
		group by 1
	),
	money as (
		-- 10 for each day money was tracked, however many entries.
		select p.user_id, 10 * count(distinct left(f.date::text, 10)) as pts
		from p
		join finance_transactions f on f.user_id = p.user_id and f.created_at >= p.starts and f.created_at < p.ends
		where left(f.date::text, 10) in (
			((f.created_at at time zone p.tz)::date)::text,
			((f.created_at at time zone p.tz)::date - 1)::text
		)
		group by 1
	)
	select p.user_id,
		round(coalesce(h.pts, 0) + coalesce(w.pts, 0) + coalesce(m.pts, 0))::integer
	from p
	left join habits h on h.user_id = p.user_id
	left join workouts w on w.user_id = p.user_id
	left join money m on m.user_id = p.user_id;
$$;

-- 4. How many move up and down in a group. A full group of 30 moves 5 each way;
--    small groups move fewer, and nobody moves when playing alone.
create or replace function public._league_up(p_size integer) returns integer
language sql immutable
as $$ select case when p_size < 2 then 0 else greatest(1, least(5, p_size / 3)) end $$;

create or replace function public._league_down(p_size integer) returns integer
language sql immutable
as $$ select least(5, p_size / 6) $$;

-- 5. Close a finished week for one group. Does nothing the second time.
create or replace function public._league_settle(p_group uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
	v_group league_groups;
	v_size integer;
begin
	select * into v_group from league_groups where id = p_group for update;
	if v_group.id is null or v_group.settled_at is not null then
		return;
	end if;

	select count(*) into v_size from league_members where group_id = p_group;

	with pts as (
		select * from _league_points(v_group.week, array(select m.user_id from league_members m where m.group_id = p_group))
	),
	ranked as (
		select m.user_id, pts.points, lp.tier,
			row_number() over (order by pts.points desc, m.joined_at, m.user_id) as place
		from league_members m
		join pts on pts.user_id = m.user_id
		join league_players lp on lp.user_id = m.user_id
		where m.group_id = p_group
	),
	result as (
		select r.*,
			case
				-- Moving up takes points; the last places drop.
				when r.points > 0 and r.place <= _league_up(v_size) and r.tier < 7 then 'up'
				when r.place > v_size - _league_down(v_size) and r.tier > 0 then 'down'
				else 'stay'
			end as outcome
		from ranked r
	),
	saved as (
		update league_members m
		set points = r.points, place = r.place, group_size = v_size, outcome = r.outcome,
			tier_after = r.tier + case r.outcome when 'up' then 1 when 'down' then -1 else 0 end
		from result r
		where m.week = v_group.week and m.user_id = r.user_id
		returning m.user_id, m.tier_after
	)
	update league_players lp set tier = s.tier_after from saved s where lp.user_id = s.user_id;

	update league_groups set settled_at = now() where id = p_group;
end;
$$;

-- 6. Everything the app shows, in one call. Also settles this player's finished
--    weeks and places them in a group for the current one.
create or replace function public.league_state(p_look text default null, p_stage integer default null, p_tz text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
	v_uid uuid := auth.uid();
	v_week date := date_trunc('week', now() at time zone 'UTC')::date;
	v_me league_players;
	v_group uuid;
	v_size integer;
	v_old uuid;
	v_members jsonb;
	v_last jsonb;
begin
	if v_uid is null then
		raise exception 'not authenticated' using errcode = '42501';
	end if;

	select * into v_me from league_players where user_id = v_uid;
	if v_me.user_id is null or not v_me.active then
		return jsonb_build_object('joined', false, 'name', v_me.name);
	end if;

	update league_players set
		look = case when p_look ~ '^[a-z0-9]{2,8}$' then p_look else look end,
		stage = least(4, greatest(1, coalesce(p_stage, stage))),
		tz = case when exists (select 1 from pg_timezone_names z where z.name = p_tz) then p_tz else tz end,
		updated_at = now()
	where user_id = v_uid;

	for v_old in
		select m.group_id from league_members m
		join league_groups g on g.id = m.group_id
		where m.user_id = v_uid and m.week < v_week and g.settled_at is null
		order by m.week
	loop
		perform _league_settle(v_old);
	end loop;

	select group_id into v_group from league_members where week = v_week and user_id = v_uid;
	if v_group is null then
		-- One at a time, so a group can't go past 30.
		perform pg_advisory_xact_lock(hashtext('league-week'), v_week - date '2000-01-01');
		select * into v_me from league_players where user_id = v_uid;

		-- Same tier first. While there are only a few players, tiers share groups
		-- rather than leaving people to play alone.
		select g.id into v_group
		from league_groups g
		join league_members m on m.group_id = g.id
		where g.week = v_week
			and (g.tier = v_me.tier or (select count(*) from league_players where active) <= 60)
		group by g.id, g.tier
		having count(*) < 30
		order by abs(g.tier - v_me.tier), count(*) desc
		limit 1;

		if v_group is null then
			insert into league_groups (week, tier) values (v_week, v_me.tier) returning id into v_group;
		end if;
		insert into league_members (week, user_id, group_id) values (v_week, v_uid, v_group)
		on conflict (week, user_id) do nothing;
		select group_id into v_group from league_members where week = v_week and user_id = v_uid;
	end if;

	select * into v_me from league_players where user_id = v_uid;
	select count(*) into v_size from league_members where group_id = v_group;

	select jsonb_agg(jsonb_build_object(
		'place', r.place, 'name', r.name, 'look', r.look, 'stage', r.stage,
		'tier', r.tier, 'points', r.points, 'me', r.user_id = v_uid
	) order by r.place) into v_members
	from (
		select lp.*, pts.points,
			row_number() over (order by pts.points desc, m.joined_at, m.user_id) as place
		from league_members m
		join league_players lp on lp.user_id = m.user_id
		join _league_points(v_week, array(select x.user_id from league_members x where x.group_id = v_group)) pts
			on pts.user_id = m.user_id
		where m.group_id = v_group
	) r;

	select jsonb_build_object('week', m.week, 'place', m.place, 'size', m.group_size,
		'points', m.points, 'outcome', m.outcome, 'tier', m.tier_after) into v_last
	from league_members m
	where m.user_id = v_uid and m.week < v_week and m.outcome is not null
	order by m.week desc limit 1;

	return jsonb_build_object(
		'joined', true,
		'name', v_me.name,
		'tier', v_me.tier,
		'week', v_week,
		'endsAt', (v_week + 7)::timestamp at time zone 'UTC',
		'up', _league_up(v_size),
		'down', _league_down(v_size),
		'members', v_members,
		'last', v_last
	);
end;
$$;

-- 7. Join, or change the league name.
create or replace function public.league_join(p_name text, p_look text default null, p_stage integer default null, p_tz text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
	v_uid uuid := auth.uid();
	v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
	if v_uid is null then
		raise exception 'not authenticated' using errcode = '42501';
	end if;
	-- No characters that make links, emails or handles.
	if char_length(v_name) not between 2 and 20 or v_name ~ '[@./\\:<>[:cntrl:]]' then
		raise exception 'invalid name' using errcode = '22023';
	end if;

	insert into league_players (user_id, name) values (v_uid, v_name)
	on conflict (user_id) do update set name = excluded.name, active = true, updated_at = now();
	return league_state(p_look, p_stage, p_tz);
end;
$$;

-- 8. Leave. Gone from this week's group at once; the tier is kept for coming
--    back, unless p_forget erases everything ("Delete all cloud data").
create or replace function public.league_leave(p_forget boolean default false)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
	v_uid uuid := auth.uid();
begin
	if v_uid is null then
		raise exception 'not authenticated' using errcode = '42501';
	end if;
	if p_forget then
		delete from league_players where user_id = v_uid;
		return;
	end if;
	delete from league_members where user_id = v_uid and outcome is null;
	update league_players set active = false, updated_at = now() where user_id = v_uid;
end;
$$;

-- 9. Signed-in users may call the three app functions; the helpers are internal.
revoke all on function public._league_points(date, uuid[]) from public, anon, authenticated;
revoke all on function public._league_settle(uuid) from public, anon, authenticated;
revoke all on function public._league_up(integer) from public, anon, authenticated;
revoke all on function public._league_down(integer) from public, anon, authenticated;
revoke all on function public.league_state(text, integer, text) from public, anon;
revoke all on function public.league_join(text, text, integer, text) from public, anon;
revoke all on function public.league_leave(boolean) from public, anon;
grant execute on function public.league_state(text, integer, text) to authenticated;
grant execute on function public.league_join(text, text, integer, text) to authenticated;
grant execute on function public.league_leave(boolean) to authenticated;

-- Let the app see the new functions straight away.
notify pgrst, 'reload schema';
