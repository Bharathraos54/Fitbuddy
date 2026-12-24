# Before the first testers

Built in M5 (24 Dec 2026). Tick each item when it is done **on the live app**.

## Setup

- **Later, not needed for the first testers** (decided 24 Dec 2026): the "Delete my account" button is built but hidden. To turn it on, run `supabase/migrations/006_delete_account.sql`, put `DeleteAccount` back on the Account page and update the privacy page. Until then, when someone asks, delete them under Authentication > Users in Supabase. That removes all their data too. In the UK, do it within a month.
- [x] **Turn on Google sign-in** (decided 24 Dec 2026: testers use Google, and email sign-up is gone, so nobody needs a reset email).
  1. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), make a project. Set the app name to FitBuddy and the audience to External. Keep only the basic scopes: `openid`, email and profile.
  2. Under Clients, create a **Web application** client. JavaScript origins: the live address, and `http://localhost:3000` for testing. Redirect URI: copy it from Supabase, under Authentication > Providers > Google.
  3. Paste the client ID and secret into that same Supabase page, and turn Google on. The secret goes nowhere else: not in the code, and not in a chat.
  4. Check the publishing status under Audience. While it says Testing, only people listed as test users may be able to sign in.
- [ ] Under Audience in Google, publish the app or add each tester's Google address as a test user.
- [ ] Set the Site URL to the live address, and allow `https://<live address>/**` and `http://localhost:3000/**` as redirect addresses.
- [ ] Put the new version on Vercel, with `AI_PLANS` off.

## Checks

- [ ] A trainer fills in [trainer-review.md](trainer-review.md)
- [ ] Someone watches all 47 videos to the end
- [ ] Sign in with Google on an iPhone and an Android phone, both in the browser and from the home-screen icon
- [ ] Build a plan signed out, continue with Google, and check the plan is still there
- [x] Sign in with Google using the email of an existing account, and check its plan and workouts are still there (24 Dec 2026, on the local version)
- [ ] Delete a throwaway account by hand in Supabase, and check its data is gone and it can't sign in
- [ ] Add FitBuddy to the home screen on an iPhone and an Android phone
- [ ] Save a split plan and log a workout from it on a real account

## Decisions

- **Who testers contact.** The privacy page says "the person who invited you". Add an email address before going beyond people we know.
- **Email accounts.** People can still sign in to one made earlier, but the app no longer makes new ones. Supabase itself still accepts email sign-ups, so switch off its Email provider once every old account uses Google.
- **Password reset** is built, but only reaches people on our Supabase team. It would need an email service, and this link in the "Reset password" template: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`
- **Google shows a supabase.co address** when people sign in, because the app isn't verified. Fine for testers we know: mention it in the invite. Fixing it needs our own web address and Google's check.
- **Apple sign-in** waits until iPhone testers ask. It needs a paid Apple developer account.

## Watching how it goes

Paste `scripts/launch-numbers.sql` into the Supabase SQL editor. It counts sign-ups, first workouts, and who finishes 8 sessions in 28 days, from data the app already keeps.

## Already checked

- On a copy of the database with two made-up people, neither could see, change or delete the other's plans, workouts, sets, profile or health limits. Deleting one account removed all of its data and left the other alone.
- On the live database, signed-out visitors get no rows from any personal table.
