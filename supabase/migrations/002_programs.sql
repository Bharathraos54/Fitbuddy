-- Onboarding and 4-week programs (M2). Run after 001. Safe to run more than once.

alter table user_profiles add column if not exists training_place text
  check (training_place in ('large_gym','small_gym','home_dumbbells'));
alter table user_profiles add column if not exists start_level smallint
  check (start_level between 1 and 3);

-- ─── HEALTH LIMITS (sensitive) ───────────────────────────────
-- Only what a plan must follow. Never the health answers themselves.
-- Kept apart from the profile so it can be read, exported or deleted on its own.
create table if not exists health_limits (
  user_id             uuid primary key references auth.users(id) on delete cascade,
  gentle              boolean not null,
  avoid_stress        text[] not null default '{}'
                        check (avoid_stress <@ array['knee','lower_back','shoulder','wrist']),
  avoid_lying_flat    boolean not null,
  avoid_static_holds  boolean not null,
  consented_at        timestamptz not null,
  screened_at         timestamptz not null
);

-- ─── PROGRAMS ────────────────────────────────────────────────
-- The plan is checked in full by the server before it gets here (lib/safety/plan-rules.ts).
create table if not exists programs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  plan_type      text not null check (plan_type in ('full','cardio','short')),
  source         text not null check (source in ('ai','template')),
  days_per_week  smallint not null check (days_per_week between 2 and 4),
  plan           jsonb not null check (jsonb_typeof(plan->'weeks') = 'array'),
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);
create unique index if not exists one_active_program on programs (user_id) where is_active;

-- Routines made from a program, so a new plan can replace them without touching the
-- ones people built themselves.
alter table routines add column if not exists program_id uuid references programs(id) on delete set null;

alter table health_limits enable row level security;
alter table programs enable row level security;
drop policy if exists "Users own their health limits" on health_limits;
create policy "Users own their health limits" on health_limits for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users own their programs" on programs;
create policy "Users own their programs" on programs for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── SAVE A PROGRAM ──────────────────────────────────────────
-- All or nothing, so nobody ends up with half a plan. Runs as the signed-in user,
-- so row level security still applies.
create or replace function save_program(input jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_program uuid;
  new_routine uuid;
  routine jsonb;
  place_in_plan integer;
  limits jsonb := input->'restrictions';
begin
  if me is null then raise exception 'Not signed in'; end if;

  -- Past workouts keep their name and sets; only the generated templates go.
  delete from public.routines where user_id = me and program_id is not null;
  update public.programs set is_active = false where user_id = me and is_active;

  insert into public.programs (user_id, plan_type, source, days_per_week, plan)
  values (me, input->>'type', input->>'source', (input->>'days')::smallint, input->'plan')
  returning id into new_program;

  for routine, place_in_plan in
    select value, position from jsonb_array_elements(input->'routines') with ordinality as r(value, position)
  loop
    -- The workouts page lists the newest routine first, so session 1 gets the latest time.
    insert into public.routines (user_id, name, program_id, created_at)
    values (me, routine->>'name', new_program, now() - place_in_plan * interval '1 second')
    returning id into new_routine;

    insert into public.routine_exercises
      (routine_id, exercise_name, sort_order, default_sets, default_reps, default_weight_kg)
    select new_routine, e->>'name', position, (e->>'sets')::int, (e->>'reps')::int, (e->>'kg')::numeric
    from jsonb_array_elements(routine->'exercises') with ordinality as x(e, position);
  end loop;

  insert into public.health_limits
    (user_id, gentle, avoid_stress, avoid_lying_flat, avoid_static_holds, consented_at, screened_at)
  values (
    me, (limits->>'gentle')::boolean,
    array(select jsonb_array_elements_text(limits->'avoidStress')),
    (limits->>'avoidLyingFlat')::boolean, (limits->>'avoidStaticHolds')::boolean, now(), now()
  )
  on conflict (user_id) do update set
    gentle = excluded.gentle, avoid_stress = excluded.avoid_stress,
    avoid_lying_flat = excluded.avoid_lying_flat, avoid_static_holds = excluded.avoid_static_holds,
    consented_at = excluded.consented_at, screened_at = excluded.screened_at;

  delete from public.workout_freq_goals where user_id = me;
  insert into public.workout_freq_goals (user_id, target_days_per_week) values (me, (input->>'days')::int);

  insert into public.user_profiles
    (id, primary_goal, days_per_week, training_place, start_level, age, height_cm, weight_kg, onboarding_completed, updated_at)
  values (me, input->>'primaryGoal', (input->>'days')::int, input->>'place', (input->>'level')::smallint,
    (input->'body'->>'age')::int, (input->'body'->>'heightCm')::numeric, (input->'body'->>'weightKg')::numeric, true, now())
  on conflict (id) do update set
    primary_goal = excluded.primary_goal, days_per_week = excluded.days_per_week,
    training_place = excluded.training_place, start_level = excluded.start_level,
    age = excluded.age, height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
    onboarding_completed = true, updated_at = now();

  return new_program;
end $$;

-- ─── AI USAGE CAP ────────────────────────────────────────────
-- Counts AI plans per day: 5 per person, 100 for all signed-out visitors, 300 overall.
-- Over the cap, or if this fails, people get the template plan instead.
create table if not exists ai_usage (
  day    date not null,
  who    text not null,
  count  integer not null default 0,
  primary key (day, who)
);
alter table ai_usage enable row level security;
revoke all on ai_usage from anon, authenticated;

create or replace function claim_ai_plan() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me text := coalesce(auth.uid()::text, 'signed-out');
  mine integer;
  everyone integer;
begin
  -- One claim at a time, so parallel requests cannot slip past the cap.
  perform pg_advisory_xact_lock(hashtext('claim_ai_plan'));
  delete from public.ai_usage where day < current_date - 30;
  select coalesce(sum(count) filter (where who = me), 0), coalesce(sum(count), 0)
    into mine, everyone from public.ai_usage where day = current_date;
  if everyone >= 300 or mine >= (case when me = 'signed-out' then 100 else 5 end) then
    return false;
  end if;
  insert into public.ai_usage as u (day, who, count) values (current_date, me, 1)
    on conflict (day, who) do update set count = u.count + 1;
  return true;
end $$;

revoke execute on function save_program(jsonb) from public, anon;
grant execute on function save_program(jsonb) to authenticated;
revoke execute on function claim_ai_plan() from public;
grant execute on function claim_ai_plan() to anon, authenticated;
