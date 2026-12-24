-- Guided workouts (M3). Run after 002. Safe to run more than once. Only adds columns.

-- Which planned session this workout is. Empty for workouts from the first version.
alter table workout_sessions add column if not exists program_id uuid references programs(id) on delete set null;
alter table workout_sessions add column if not exists week smallint check (week between 1 and 4);
alter table workout_sessions add column if not exists position smallint check (position between 1 and 4);
-- Swaps for this session only: planned exercise id -> the one done instead.
alter table workout_sessions add column if not exists swaps jsonb not null default '{}'
  check (jsonb_typeof(swaps) = 'object');

-- One workout per planned session, so tapping Start twice carries on instead of starting again.
create unique index if not exists one_workout_per_planned_session
  on workout_sessions (user_id, program_id, week, position);

-- Library id, and what "reps" counts (some exercises are timed).
alter table session_sets add column if not exists exercise_id text;
alter table session_sets add column if not exists measure text not null default 'reps'
  check (measure in ('reps','seconds','minutes'));

-- Tapping Log twice for the same set saves it once.
create unique index if not exists one_row_per_set on session_sets (session_id, exercise_id, set_number);
