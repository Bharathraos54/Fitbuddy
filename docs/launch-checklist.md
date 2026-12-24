# Before the first testers

Built in M5 (24 Dec 2026). Tick each item when it is done **on the live app**.

## Setup

- **Later, not needed for the first testers** (decided 24 Dec 2026): the "Delete my account" button is built but hidden. To turn it on, run `supabase/migrations/006_delete_account.sql`, put `DeleteAccount` back on the Account page and update the privacy page. Until then, when someone asks, delete them under Authentication > Users in Supabase. That removes all their data too. In the UK, do it within a month.
- [ ] **Choose an email service.** Password reset is the only email the app needs, as new accounts don't have to confirm. Supabase's built-in email only reaches people on our Supabase team, a few an hour, so testers would never get a reset link. Set one up under Authentication > Emails > SMTP.
- [ ] **Change the "Reset password" email link**, under Authentication > Emails, to:
      `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`
      The default link only works in the browser that asked for it. People often open email in another one.
- [ ] Set the Site URL to the live address, and allow `https://<live address>/**` and `http://localhost:3000/**` as redirect addresses.
- [ ] Put the new version on Vercel, with `AI_PLANS` off.

## Checks

- [ ] A trainer fills in [trainer-review.md](trainer-review.md)
- [ ] Someone watches all 47 videos to the end
- [ ] Reset a password on a phone, opening the email in a different browser
- [ ] Delete a throwaway account by hand in Supabase, and check its data is gone and it can't sign in
- [ ] Add FitBuddy to the home screen on an iPhone and an Android phone
- [ ] Save a split plan and log a workout from it on a real account

## Decisions

- **Who testers contact.** The privacy page says "the person who invited you". Add an email address before going beyond people we know.
- **Confirming emails.** Off now, so sign-up is quick, but a mistyped email means a password can't be reset.

## Watching how it goes

Paste `scripts/launch-numbers.sql` into the Supabase SQL editor. It counts sign-ups, first workouts, and who finishes 8 sessions in 28 days, from data the app already keeps.

## Already checked

- On a copy of the database with two made-up people, neither could see, change or delete the other's plans, workouts, sets, profile or health limits. Deleting one account removed all of its data and left the other alone.
- On the live database, signed-out visitors get no rows from any personal table.
