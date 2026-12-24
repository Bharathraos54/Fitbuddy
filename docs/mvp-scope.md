# FitBuddy MVP: "Your first 4 weeks at the gym"

**Locked v1.0, 23 Dec 2026.** Built from the [discovery doc](discovery.md) and the teardowns of [Fitbod and Cult.fit](teardown-fitbod.md) and [Gymifi](teardown-gymifi.md).

## Wedge

> **FitBuddy is a gym coach for beginners who feel lost.** It gives you a simple weekly plan built on what you can actually do, explains every exercise, and tells you when you're ready for more. **No paywall before your first workout.**

## The one job the MVP must do

Get a total beginner from "just joined a gym" to **8+ completed sessions in 4 weeks**, feeling that they know what they're doing.

Everything that doesn't serve that job is out.

## What we're keeping from competitors, and what we're fixing

| Learned from | Keep | Fix |
|---|---|---|
| Fitbod | Value before commitment; equipment context; reminders on chosen days | Hard paywall; jargon; no weekly plan; progression with no explanation |
| Gymifi | Explains the goal while asking; polished inputs; health screen | Sign-up wall first; making beginners choose a split; stalls at generation |
| Cult.fit | **Ability test** (knee push-ups, squats, plank); weekly view; warm-up section; concrete start weights | Buried in the UI; no "why"; 6-day intermediate default for beginners |
| Trainer review | Removing decision fatigue is the product | No form guidance; passive dependence; no accountability |

## MVP scope

### P0: must ship

1. **Short onboarding (≤ 6 screens, about 90 seconds)**
   - Goal: 3 options with one plain-language line each (Build muscle, Lose fat, Get fit and strong).
   - **Ability check:** knee push-ups, bodyweight squats and plank hold, each answered with a range. This replaces "rate your experience".
   - Days per week: 2, 3 or 4, with **3 pre-selected and recommended**.
   - Where you train: large gym, small gym, or home with dumbbells.
   - **Safety screen:** injuries, heart conditions, pregnancy, recent surgery, plus diabetes, BP, thyroid and PCOS. A "yes" to a red-flag item means we **advise seeing a professional first** and offer a gentle, low-intensity plan, or stop.
   - Age, height and weight are optional.
   - The diet questions move out of onboarding (Phase 3).
2. **Plan generation with guardrails**
   - The AI chooses **only from a vetted exercise library**, a seeded table of about 40 beginner-safe exercises with cues. It never invents exercises.
   - **One recommended plan, shown first with the reason for it.** Two alternatives sit behind "See 2 other options", each with "good if" and "trade-off" lines. The user can continue without opening them.
   - The three plans: full body, strength + cardio, and short sessions. Described in plain words, with no split jargon.
   - The recommendation depends on goal, days and the safety screen. A red flag always leads to the gentler short plan.
   - The AI produces a **4-week program** with conservative starting weights, and each exercise has a "why it's in your plan" line.
   - Server-side validation (schema, sets and reps within safe ranges, library IDs only). If the AI fails or times out, **a fallback template plan** is used. That fixes the Gymifi-style stall.
   - The Claude endpoint gets rate limiting and a per-user cap.
3. **Weekly plan view**: a week strip, today's session, a warm-up block, estimated time, and the week's progress (e.g. 2 of 3 done).
4. **Exercise guide** for every exercise:
   - 3 form cues
   - 2 common mistakes
   - "what you should feel"
   - start and finish drawings, plus a "Watch a video" button
   - **an easier/harder or "machine busy" swap** (same movement pattern, from the library)
5. **Tap-first session logger**: large buttons, sets pre-filled from the plan, one tap to log each set. After each exercise it asks "How did that feel?": easy, just right, or hard.
6. **Explained progression (rules, not AI)**
   - Double progression: hit the top of the rep range on all sets for 2 sessions running, or for 1 session rated "easy", then the weight goes up by the smallest step.
   - It always shows why, e.g. "You hit 3×12 at 20 kg twice. Try 22.5 kg."
   - Marking "hard" holds the weight.
   - Two cautious additions (M4, for the trainer to review): gentle plans never suggest a heavier weight, and nobody is told to go up after a break of more than 3 weeks.
7. **Progress dashboard**: reports whether the user is meeting their goals.
   - This week: sessions done against the weekly goal (e.g. 2 of 3), with goal met, sessions to go, or missed by.
   - 4-week goal: total sessions against the target (weekly goal × 4), a bar per week, and how many weekly goals were met.
   - Weights: start → now for each lift.
   - Weeks are 7 days long and start with the first finished workout, so nobody starts behind.
   - Weekly, not daily, so rest days never count against the user.
8. **No paywall.** The whole MVP is free.

### P1: experiment, built behind a flag

9. **Voice mode.** It's a strong idea, but unproven at the gym.
   - **Voice setup at home:** "Tell me about yourself and your goal". The AI fills in the onboarding answers and shows them on screen to confirm.
   - **Voice logging at the gym:** "3 sets of 10 at 20 kilos". It's parsed, shown for confirmation, and tapping is always available.
   - Built with the browser's speech recognition (no extra cost) and Claude to parse.
   - Validate with interview question 15 ("would you talk to your app at the gym?").
10. Reminders on chosen training days (PWA push notifications).

### Parked: dashboard coaching messages

11. A short message on the dashboard that responds to how the user is doing. Set aside for now; the dashboard itself is P0.
    - **Goal met:** acknowledge it.
    - **Some sessions done, goal missed:** encourage, and credit the work done.
    - **Well behind:** a nudge, then ask whether the plan needs readjusting (fewer days, shorter sessions) and let them commit to a new one.
    - Never guilt the user: missed weeks leading to guilt is one of the frictions in the discovery doc.
    - The proposed AI weekly coach would build on this. It waits until after the MVP: see [architecture](architecture.md).

### Out of MVP

- Diet plans (Phase 3)
- Camera form checks
- Social features
- Payments
- Wearables
- Coach marketplace

## How this maps to today's code

| Area | Today | MVP change |
|---|---|---|
| `app/onboarding/page.tsx` | 4 steps; includes diet; self-rated fitness level | Rewrite: ability check, safety screen, recommended days, no diet |
| `app/api/generate-plan/route.ts` | Free-form Claude prompt; workout and meals; `claude-sonnet-4-6` | Library-constrained, 4-week, validated, fallback, rate-limited; update to the current model |
| `supabase/schema.sql` | routines, sessions, sets… | Add `exercises` (library with cues and swaps), `program_weeks`, a `feel` column on sets, `safety_flags` on the profile |
| `app/workouts/*` | Routines, session logger | Weekly plan view, exercise guide, swap, explained progression |
| `app/progress`, `app/goals` | Charts and goals | One dashboard: weekly goal, 4-week goal, weights per lift |
| `app/diet` | Food search and logging | Hide from navigation for the MVP (keep the code) |

## Build order (milestones)

1. **M1: Foundations.** Exercise library (schema, RepDB import, cues, video links) and the safety rules.
2. **M2: Onboarding v2 and plan generation.** Guardrails, validation, fallback.
3. **M3: Weekly plan view, exercise guide and guided workout.** Includes swaps and set logging, moved up from M4 so "Start" never led to the old screens.
4. **M4: "How did that feel?", progression and progress dashboard.**
5. **M5: Polish and launch to testers.** Check users can only see their own data, tests for the safety and progression rules, clear error states, PWA install, analytics events (onboarding done, session done, W1/W4), preview deploy. Also Google sign-in (instead of email sign-up), password reset and a privacy page. Delete account is built but hidden. What is left is in the [launch checklist](launch-checklist.md). Analytics come from a database query, not a tracking tool.
6. **M6: Voice experiment** (P1).

Each milestone ships as its own PR and Vercel preview.

## Success metrics

- **North star:** % of new users completing 8+ sessions within 28 days.
- **Activation:** % who finish onboarding and log their first session within 7 days.
- **Trust:** "I know what to do at the gym" rated 1–5, at signup and at week 4.
- **Guardrails:** 0 plans outside safe ranges; AI failure rate, and how often the fallback is used.

## Decisions

1. **Voice: after the core MVP.** Tapping ships first; voice is the M6 experiment.
2. **First testers: UK and India.** Recruit in both and read the results separately, since each group will be small. Weights in kg for both.
3. **Exercise library: RepDB free tier, plus our own cues** ([comparison](exercise-data-sources.md)). A qualified trainer reviews the content before public launch.
   - Show "Exercise data by RepDB (repdb.co)" as a visible link on the app's about or credits screen.
   - Load the data and drawings into Supabase. Never commit them: the repo is public and the licence bans republishing.
   - Don't rely on RepDB's safety tags. The safety screen uses our own rules.
4. **Video: a "Watch a video" button with a hand-picked YouTube video** for each of our ~40 exercises, in YouTube's own player. Pick YouTube Shorts of a minute or less; use a longer video only when no suitable Short exists. Never charge for the video, block its ads or run our own around it. If a video is missing or removed, the drawings and steps still work.
5. **AI plan picks: off for the first testers** (23 Dec 2026). Plans come from the rules alone. In a real test, AI picks were nearly the same as the standard ones, and added about 3 seconds and 3 cents a plan. This overrides the AI parts of P0 item 2. The code stays, so it can be switched on later ([architecture](architecture.md)). **Same day, for later:** the AI will write the recommended plan, not only pick exercises, and code will check it. It stays off until an eval shows it beats the standard plans.
6. **Second persona: people who have trained on and off** (24 Dec 2026). First testers will include them, so they get split plans (push / pull / legs, upper / lower and others), and sex sets starting weights for everyone. M5 waited for this. Details: [safety rules](safety-rules.md), section 5.

## Changing the scope

Anything new goes to the parked list unless it replaces something in P0.
