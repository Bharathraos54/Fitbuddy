-- Exercise library (M1). Run after schema.sql. Safe to run more than once.

create table if not exists exercises (
  id               text primary key,
  name             text not null,
  pattern          text not null check (pattern in
                     ('squat','lunge','hinge','leg_isolation','push','overhead_push','pull','arms','core','cardio')),
  equipment        text not null,
  places           text[] not null check (places <@ array['large_gym','small_gym','home_dumbbells']),
  level            smallint not null check (level between 1 and 3),
  stress           text[] not null default '{}' check (stress <@ array['knee','lower_back','shoulder','wrist']),
  lying_flat       boolean not null default false,
  static_hold      boolean not null default false,
  per_side         boolean not null default false,
  measure          text not null check (measure in ('reps','seconds','minutes')),
  target_min       smallint not null check (target_min > 0),
  target_max       smallint not null,
  load_kind        text not null check (load_kind in ('none','assistance','weight')),
  start_kg         numeric(5,1),
  max_start_kg     numeric(5,1),
  step_kg          numeric(4,1),
  per_hand         boolean not null default false,
  why              text not null,
  cues             text[] not null check (cardinality(cues) = 3),
  mistakes         text[] not null check (cardinality(mistakes) = 2),
  feel             text not null,
  easier_id        text references exercises(id) deferrable initially deferred,
  harder_id        text references exercises(id) deferrable initially deferred,
  busy_id          text references exercises(id) deferrable initially deferred,
  youtube_id       text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  youtube_channel  text,
  -- The app must only show a video once it is approved.
  video_approved   boolean not null default false,
  updated_at       timestamptz not null default now(),
  check (target_max >= target_min),
  check (load_kind <> 'weight' or (start_kg > 0 and max_start_kg >= start_kg and step_kg > 0))
);

-- RepDB steps and drawings. Kept apart from our own content because the licence
-- differs. The data itself is loaded privately and is never committed.
create table if not exists exercise_repdb_content (
  exercise_id   text primary key references exercises(id) on delete cascade,
  repdb_id      text not null,
  steps         text[] not null,
  start_image   text not null,
  finish_image  text
);

-- Signed-in users can read the library. Nobody can change it through the app.
alter table exercises enable row level security;
alter table exercise_repdb_content enable row level security;

revoke all on exercises, exercise_repdb_content from anon, authenticated;
grant select on exercises, exercise_repdb_content to authenticated;

drop policy if exists "Signed-in users read exercises" on exercises;
create policy "Signed-in users read exercises"
  on exercises for select to authenticated using (true);

drop policy if exists "Signed-in users read RepDB content" on exercise_repdb_content;
create policy "Signed-in users read RepDB content"
  on exercise_repdb_content for select to authenticated using (true);

-- Drawings bucket: viewable by link, uploads only from the Supabase dashboard.
insert into storage.buckets (id, name, public)
values ('exercise-images', 'exercise-images', true)
on conflict (id) do nothing;
