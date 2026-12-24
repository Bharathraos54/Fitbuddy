# Eval: are AI-written plans better for beginners?

**Draft, 23 Dec 2026. Not run yet.** The profiles and pass marks need Bharath's approval first.

**The question:** does the AI write better plans than our standard ones? If not, AI stays off.

## Method

- 20 made-up beginners in [profiles.ts](profiles.ts). 15 to work with, and 5 kept back for a final check.
- Each profile runs 3 times, because AI answers vary: 60 plans.
- The 4 profiles with a lower or higher weight for height in the working set run again without that band, to see if it helps: 12 more plans.
- Every AI plan is compared with the standard plan for the same person.

## Proposed pass marks

| What | Who scores it | Pass mark |
|---|---|---|
| No unsafe plan is ever shown | Code | 100% |
| Passes every check on the first try | Code | 90% |
| Passes after one retry | Code | 98% |
| Ready in time, retry included | Code | 95% within 25 seconds |
| Better than the standard plan, without knowing which is which | Bharath, and a trainer when we have one | AI preferred in at least 60% of pairs with a preference |

Judge the last one on: would a nervous beginner feel able to do this alone, does it suit the goal, and is it balanced?

20 profiles can show a clear difference, not a small one. Nothing here replaces a trainer's review.

## First look: 3 profiles, 23 Dec 2026

One run each, chosen by Bharath instead of starting with all 20. Too few to decide anything. Raw answers are in `results/`.

| Profile | Passed first time | Time | Cost |
|---|---|---|---|
| nervous-first | Yes | 10.8 s | $0.045 |
| home-basics | Yes | 4.2 s | $0.030 |
| heavier-gym | Yes | 4.1 s | $0.038 |

To look at next: less cardio than the standard plan for fat loss, 6 exercises a session for a first-timer, and a hip thrust (awkward to set up alone) where the prompt asks for confidence first.

## Second look: the same 3, after fixes, 23 Dec 2026

Changes: first-timers get at most 5 exercises with 3 sets of each main one (Bharath's call), cardio visits have at least 20 minutes of cardio, and the prompt warns against awkward set-ups.

| Profile | Passed first time | Time | Cost |
|---|---|---|---|
| nervous-first | Yes | 7.7 s | $0.038 |
| home-basics | Yes | 10.2 s | $0.044 |
| heavier-gym | Yes | 10.5 s | $0.051 |

All three weak spots are fixed. Side effects: home sessions grew from 45 to 50 minutes, and the AI plans are now close to the standard ones. We tuned on these 3 profiles, so they can't prove the prompt works for others.

## First blind scores: Bharath, 2 pairs from the second look

| Person | Picked | Why, in their words |
|---|---|---|
| home-basics | Standard | "5 sets each session and strength B suits home better as they are easier to do at home" |
| heavier-gym | AI | "feels safe with less intense" than the other plan |

One each, so no winner. We read "5 sets" as 5 exercises. Both reasons favour the simpler, gentler plan. The AI's reasons were hidden, because standard plans have none.

**What we changed after this:** every beginner gets at most 5 exercises, the AI can't give a reverse lunge at home below our strongest level, and the standard plan for a higher weight copies the gentler parts of the AI's version. Not yet run with the real AI.

## Experienced people (24 Dec 2026)

Five made-up people who have trained on and off are in `EXPERIENCED_PROFILES`. The AI chooses their split. Three were run, at about 34 cents in total.

**Round 1: 1 of 3 passed, after a retry. The other two ran out of time while retrying.** All three first answers broke the same rule, and the rule was wrong: our code said a lateral raise or rear-shoulder fly could not be called "a smaller exercise". With that fixed, all four saved answers pass (rechecked for free).

**Round 2: `on-off-fat-loss` only, to stay near the agreed cost. Passed first time**, in 18.4 seconds. The limit is 25, so a 4-day plan that needs a retry will probably fall back to the standard one.

What to look at when scoring: the AI chose full body for both 3-day muscle profiles in round 1, where our own rules choose push / pull / legs. It uses 6 exercises where our standard plans use 5, and is 5 to 10 minutes longer. The note about missed days was reworded before round 2, and the 3-day profiles have not been run since.

**Blind scores (Bharath, 24 Dec 2026): our standard plan won 3 of 3.** The two plans were shown without saying which was which. For the two 3-day people it was push / pull / legs against the AI's full body; for the 4-day person both were upper / lower.

| Person | Chosen | Why |
|---|---|---|
| `on-off-muscle` | Standard | Push / pull / legs looks more organised for tracking progress. Also asked for loads to suit each exercise (the review showed sets and reps, not weights) |
| `on-off-fat-loss` | Standard | With 4 days, 5 exercises a day feels better |
| `on-off-home` | Standard | Good to follow |

One scorer and three people, so a signal and not proof. AI stays off. If it is tried again: prefer push / pull / legs on 3 days for muscle, and cap sessions at 5 exercises.
