-- Split plans for people who have trained before, and sex for starting weights. Run after 004.
-- Safe to run more than once. Deletes no data.

alter table programs drop constraint if exists programs_plan_type_check;
alter table programs add constraint programs_plan_type_check
  check (plan_type in ('full','cardio','short','full_split','upper_lower','push_pull_legs','muscle_pairs'));

-- save_program now also saves gender, in a column the profile already had. Null when they
-- prefer not to say. Otherwise the same as in 004.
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
    (id, primary_goal, days_per_week, training_place, start_level, gender, age, height_cm, weight_kg, onboarding_completed, updated_at)
  values (me, input->>'primaryGoal', (input->>'days')::int, input->>'place', (input->>'level')::smallint, input->>'gender',
    (input->'body'->>'age')::int, (input->'body'->>'heightCm')::numeric, (input->'body'->>'weightKg')::numeric, true, now())
  on conflict (id) do update set
    primary_goal = excluded.primary_goal, days_per_week = excluded.days_per_week,
    training_place = excluded.training_place, start_level = excluded.start_level, gender = excluded.gender,
    age = excluded.age, height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
    onboarding_completed = true, updated_at = now();

  return new_program;
end $$;
