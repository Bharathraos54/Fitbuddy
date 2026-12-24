-- Lets someone delete their own account. Run after 005.
-- Safe to run more than once. Deletes nothing by itself.

-- Runs with the owner's rights, because people cannot touch auth.users themselves.
-- It takes no input, so it can only ever delete the person who is signed in.
create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in'; end if;
  -- The one table that isn't linked to the account.
  delete from public.ai_usage where who = me::text;
  -- Everything else is deleted with it: plans, workouts, sets, profile, health limits, meals.
  delete from auth.users where id = me;
end $$;

revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;
