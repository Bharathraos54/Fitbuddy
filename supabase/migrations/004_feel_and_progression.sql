-- "How did that feel?" and progression (M4). Run after 003. Safe to run more than once.
-- Adds one column and updates save_program. Deletes nothing when run.

alter table session_sets add column if not exists feel text check (feel in ('easy','right','hard'));

-- save_program no longer writes routines: no screen has read them since M3.
-- Otherwise the same as in 002. "create or replace" keeps who may run it.
create or replace function save_program(input jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_program uuid;
  limits jsonb := input->'restrictions';
begin
  if me is null then raise exception 'Not signed in'; end if;

  -- Templates made by an earlier version of this function. Past workouts keep their sets.
  delete from public.routines where user_id = me and program_id is not null;
  update public.programs set is_active = false where user_id = me and is_active;

  insert into public.programs (user_id, plan_type, source, days_per_week, plan)
  values (me, input->>'type', input->>'source', (input->>'days')::smallint, input->'plan')
  returning id into new_program;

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
