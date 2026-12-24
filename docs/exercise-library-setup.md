# Setting up the exercise library

The library has two parts:

- **Our content** (cues, mistakes, targets, swaps, safety details): `lib/exercises/library.ts`, committed.
- **RepDB's steps and drawings**: downloaded to `private/`, which git ignores. Never commit it: the repo is public and RepDB's licence bans republishing.

## Load it into Supabase

1. In a terminal in this folder, run `npm run library:import`. It creates `private/repdb/`.
2. In Supabase, open **SQL Editor**, start a new query, paste all of `private/repdb/run-in-supabase.sql` and press **Run**. It creates the tables, fills them and creates an `exercise-images` bucket. It is safe to run again.
3. Open **Storage**, choose `exercise-images`, and upload every file inside `private/repdb/images/` (the files, not the folder).

To check: the **Table Editor** should show 47 rows in `exercises` and 47 in `exercise_repdb_content`, and the bucket should hold 87 files.

## Changing an exercise

1. Edit `lib/exercises/library.ts`.
   For videos, pick a YouTube Short of a minute or less. Use a longer one only if no suitable Short exists.
2. Run `npm run library:seed`, then `npm test`.
3. Run the import again and paste the new SQL file into Supabase.

The app's code and the database both come from `library.ts`, so don't edit the tables by hand.

## Before public launch

- [ ] A person has watched each video from start to finish. All 47 were approved as a list for now (23 Dec 2026), not one by one. To hide one, set `approved: false`; the app must not show unapproved videos.
- [ ] The reverse lunge video's length has been checked.
- [ ] A qualified trainer has reviewed the exercises, starting weights and [safety rules](safety-rules.md).
- [ ] The RepDB credit link is on the app's about or credits screen.
