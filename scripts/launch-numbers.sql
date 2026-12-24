-- How the first testers are doing. Read-only: paste into the Supabase SQL editor.
-- Uses only what the app already stores, so no tracking tool is needed.
-- Targets and definitions: docs/mvp-scope.md, "Success metrics".

with people as (
  select u.id, u.created_at as joined,
    exists (select 1 from programs p where p.user_id = u.id) as has_plan,
    (select min(s.completed_at) from workout_sessions s
      where s.user_id = u.id and s.program_id is not null) as first_done,
    (select count(*) from workout_sessions s
      where s.user_id = u.id and s.program_id is not null
        and s.completed_at < u.created_at + interval '28 days') as done_in_28_days,
    exists (select 1 from workout_sessions s
      where s.user_id = u.id and s.program_id is not null
        and s.completed_at >= u.created_at + interval '21 days'
        and s.completed_at < u.created_at + interval '28 days') as active_in_week_4
  from auth.users u
)
select
  count(*) as signed_up,
  count(*) filter (where has_plan) as saved_a_plan,
  -- Only people who have had the full time are counted below.
  count(*) filter (where joined < now() - interval '7 days') as here_7_days,
  count(*) filter (where joined < now() - interval '7 days' and first_done < joined + interval '7 days') as first_workout_in_7_days,
  count(*) filter (where joined < now() - interval '28 days') as here_28_days,
  count(*) filter (where joined < now() - interval '28 days' and active_in_week_4) as active_in_week_4,
  count(*) filter (where joined < now() - interval '28 days' and done_in_28_days >= 8) as finished_8_in_28_days
from people;
