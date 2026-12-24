# Safety rules

**Draft: not yet reviewed by a qualified trainer or health professional.** These are fixed rules in code, not AI. Code: `lib/safety/`. Tests: `npm test`.

## 1. Health screening

| Answer | What happens |
|---|---|
| Under 18 | No plan |
| Skipped or unclear answers | Asked again. Silence never counts as healthy |
| Heart condition or chest pain; dizziness or fainting; told to exercise only under supervision; recent surgery; pregnant or recently given birth | No plan until they confirm a professional has said yes, then a gentle plan |
| Injury or pain in the knee, back, shoulder or wrist | Gentle plan without exercises that load that area |
| Injury or pain somewhere else, or in 3 or more areas | Professional first: we can't tell what is safe |
| High blood pressure | Gentle plan, no long static holds, advice to see a GP |
| Diabetes, or another condition such as thyroid or PCOS | Normal plan, with advice to check first |

Pregnancy also removes exercises done lying flat.

This is stricter than the prototype, which offered a gentle plan straight away for red flags. It also adds two questions the prototype missed: dizziness or fainting, and supervised exercise only.

## 2. Every plan must pass these checks

- Only exercises in our library that suit the person's place, level and health answers. Swaps go through the same check.
- 4 weeks, 2 to 4 days a week, 3 to 6 exercises a session, 1 to 3 sets (up to 4 on a split plan).
- Reps, seconds or minutes stay within each exercise's own range.
- Starting weight stays under each exercise's day-one limit.
- Weights never rise on a schedule. They go up only from what the person logs.
- Gentle plans: first-timer exercises only, at most 4 exercises and 2 sets, and up to 60% of the normal weight limit.

A plan that fails any check is thrown away and replaced with a fallback. It is never patched up.

## 3. Health data (decided 23 Dec 2026)

- **We ask for consent first.** The questions stay hidden until the person agrees. Taking consent back clears the answers.
- **Answers are used once, then discarded.** They go to our server to work out the limits. They are never saved or logged.
- **We save only the limits** (gentle plan, body areas to avoid, no lying flat, no static holds) and the consent and screening dates, in their own table, `health_limits`. Limits still hint at health, so treat them as sensitive.
- **Nothing about health goes to the AI.** Anyone who ticks a health question gets a plan built only from rules.
- **Before saving**, the plan and its limits stay on the person's own device for up to a day.
- **Deleting the account deletes the limits.** For now we do this by hand when someone asks. The button is built but hidden until migration 006 runs.

## 4. Age, height and weight

Age is required. Height and weight are optional. They are saved in the profile, covered by the same consent. The exact numbers are never sent to the AI. It gets two broad bands instead: under 65 or 65 and over, and lower, middle or higher weight for height (or not given).

| What we see | What changes |
|---|---|
| Under 18 | No plan |
| 65 or over | First-timer exercises only, plus advice to see a GP first if they have not exercised for some time |
| BMI 27.5 or more | Exercises that support the body come first (machines, seated, floor). Step-ups, planks, push-ups and treadmill walking come last. Our standard plans use a seated leg curl instead of a dumbbell Romanian deadlift where there is one, and 2 sets of core instead of 3 |
| BMI under 18.5 | No fat-loss plan. Strength instead, plus advice on when to see a GP |

- 27.5 is the NHS obesity threshold for Asian, Black and Middle Eastern backgrounds (30 for most others). We use it for everyone because it only makes plans easier, and we don't ask about ethnicity.
- **They do not change starting weights**, except that people aged 65 or over always get the lightest ones.
- These rules hold whoever writes the plan. For an AI plan, code rejects exercises that hold up a lot of body weight when BMI is 27.5 or more and something more supportive does the same job.
- We never show a BMI number or label. The AI writes no text, so it can't comment on anyone's body.

## 5. Experience, sex and starting weights (added 24 Dec 2026)

**Who gets a split plan** (`lib/plans/splits.ts`): people who say they have trained before, are under 65, score above our starting level in the ability check, and have no health limits. Everyone else gets the beginner plans.

- The sessions are fixed for each number of days. With 4 days, the last two are back to back and never share a main muscle.
- Week 1 has at most 2 sets of each exercise. Week 2 is the full plan. Weeks 3 and 4 add one set to the first two big exercises, up to 4.
- 4 to 6 exercises and 25 to 60 minutes a visit. From week 2, at least 6 sets a week each for legs, push and pull, with an upper limit for every muscle.

**Sex changes starting weights and nothing else** (`lib/plans/weights.ts`). It is optional, and never sent to the AI.

| Group | How the first weight is set | Leg press | Chest press |
|---|---|---|---|
| New woman, or prefer not to say | Our lightest weight | 20 kg | 10 kg |
| New man | Lightest weight ÷ 0.65 for legs, ÷ 0.55 for the rest | 30 kg | 20 kg |
| Experienced woman, or prefer not to say | 1.5 × new woman | 30 kg | 15 kg |
| Experienced man | 1.5 × new man | 45 kg | 30 kg |

- The 0.65 and 0.55 come from research on average strength (see Sources). **The 1.5 is our own estimate.**
- Health limits, 65 or over, or our starting level in the ability check: always the lightest weight, whatever their sex.
- Every weight stays under the exercise's day-one limit. Experienced people are told to use their usual weight if they know it. After the first session, only what they log counts.
- **Big jumps:** if the next weight is more than 20% heavier, people first need 3 extra reps on every set. This applies to everyone.
- A new plan carries on from the weights reached on earlier plans, unless the person now has health limits.
- We do not adjust for the menstrual cycle: the evidence is not settled.

## 6. What the AI may do (changed 23 Dec 2026, switched off)

It writes the sessions of the recommended plan: which library exercises, in what order, the sets and rep ranges, and a reason picked from our approved list. The safety rules are in its instructions, **and code checks its answer**. A rule in the instructions only guides it. The code check is what protects people.

It never writes text that people read, and never sets weights. The two alternative plans always come from rules.

An AI plan must pass the checks in section 2, plus these (`lib/plans/quality.ts`):

- Every strength session has a main leg, push and pull exercise, when the person's list has them. Full-body and cardio plans also have core work every week.
- Bigger exercises first, then smaller ones, then core.
- 20 to 50 minutes a visit, or 20 to 35 for the short plan.
- Weekly sets: at most 21 for legs, 12 each for push and pull, 15 for core, 9 for arms. No limit is below what our standard plans already reach.
- At most 5 exercises a session for every beginner. First-timers also get 3 sets of every main exercise from week 2.
- No reverse lunge at home unless the person is strong for a beginner, when an easier leg exercise is available.
- A cardio visit has at least 20 minutes of cardio in total, when there are two or more ways to do it.
- Each reason is true of its exercise. For example, "the machine guides the movement" is only allowed for guided machines.

For split plans the AI also chooses the split, from the ones that fit the person's days. The checks in section 5 replace the list above.

If a plan breaks a rule, the AI gets the exact problems and one more try. If that fails, or it takes over 25 seconds in total, or the daily cap is reached (5 per person, 100 for signed-out visitors, 300 overall), the person gets the standard plan. One retry counts as the same use.

## 7. For the trainer or health professional to check

- The time limits in the questions: dizziness in the last 12 months, surgery or birth in the last 6 months. The surgery and birth limits are our own guess.
- **No first-timer pulling exercise for home.** Those plans use a biceps curl instead. Someone at home with a shoulder limit also gets no pushing exercise.
- The age and BMI rules above, especially which exercises count as supporting the body.
- **The numbers in sections 5 and 6**: weekly sets, visit lengths, and what counts as a main or smaller exercise.
- The instructions for the AI (`SYSTEM_PROMPT` in `lib/plans/ai.ts`), especially what suits each goal.
- **Starting weights**: the four groups in section 5, the 1.5 estimate and the 20% rule.
- Which cardio machines suit a knee injury. The library currently allows all of them.

## 8. Later

- **Barbell lifts.** The library has none, and experienced people will expect them.

## Sources

- [NHS: exercise for older adults](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/): applies from 65; when to see a GP first
- [NHS: obesity](https://www.nhs.uk/conditions/obesity/): BMI thresholds. The 18.5 underweight threshold is the standard WHO one, which the NHS page does not state
- [NHS: underweight adults](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/advice-for-underweight-adults/): when to see a GP; strength training can help
- [PAR-Q+ 2025](https://eparmedx.com/wp-content/uploads/2025/01/PARQPlus2025Fillable.pdf): the general health questions, and advice to talk to a professional first in pregnancy
- [NHS: exercise in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/exercise/): avoid lying flat for more than a few minutes in later pregnancy
- [NHS: activity guidelines](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/): strength work on at least 2 days a week; see a GP first if you have conditions or concerns
- [ACSM position stand, 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/): 8 to 12 reps, 2 to 3 days a week for novices; add 2 to 10% after beating the target in two sessions running. A newer ACSM update exists and should be checked
- [Harvard Health: strength training and blood pressure](https://www.health.harvard.edu/heart-health/strength-training-and-blood-pressure)
- [Diabetes UK: blood sugar and exercise](https://www.diabetes.org.uk/living-with-diabetes/exercise/blood-sugar-levels)
- Strength by sex: [147 untrained adults, 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC9219326) (calculated one-rep maxes on machines: women's average was 48% of men's on chest press, 56% on lat pulldown, 65% on leg press); [Nuzzo and Pinto, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11971925) (50 to 60% upper body, 60 to 70% lower body, citing a 2023 review we have not read)
- [Roberts et al., 2020](https://pubmed.ncbi.nlm.nih.gov/32218059/): men and women gain similarly from training. Search summary only, not the paper
- [Menstrual cycle and strength training, 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10076834/)

Set limits, starting weights, "static hold" rules, the 60% figure and which body areas each exercise loads are our own cautious judgement. They are the first things a trainer should check.
