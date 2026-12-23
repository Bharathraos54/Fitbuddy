# Safety rules

**Draft: not yet reviewed by a qualified trainer or health professional.** These are fixed rules in code, not AI. Code: `lib/safety/`. Tests: `npm test`.

## 1. Health screening

| Answer | What happens |
|---|---|
| Under 18 | No plan |
| Skipped or unclear answers | Asked again. Silence never counts as healthy |
| Heart condition or chest pain; dizziness or fainting; told to exercise only under supervision; recent surgery; pregnant or recently given birth | No plan until they confirm a professional has said yes, then a gentle plan |
| Injury or pain in the knee, back, shoulder or wrist | Gentle plan without exercises that load that area |
| Injury or pain somewhere else | Professional first: we can't tell what is safe |
| High blood pressure | Gentle plan, no long static holds, advice to see a GP |
| Diabetes, or another condition such as thyroid or PCOS | Normal plan, with advice to check first |

Pregnancy also removes exercises done lying flat.

This is stricter than the prototype, which offered a gentle plan straight away for red flags. It also adds two questions the prototype missed: dizziness or fainting, and supervised exercise only.

## 2. Every plan must pass these checks

- Only exercises in our library that suit the person's place, level and health answers. Swaps go through the same check.
- 4 weeks, 2 to 4 days a week, 3 to 6 exercises a session, 1 to 3 sets.
- Reps, seconds or minutes stay within each exercise's own range.
- Starting weight stays under each exercise's day-one limit.
- Weights never rise on a schedule. They go up only from what the person logs.
- Gentle plans: first-timer exercises only, at most 4 exercises and 2 sets, and up to 60% of the normal weight limit.

A plan that fails any check is thrown away and replaced with a fallback. It is never patched up.

## 3. To settle in later milestones

- **M2: health answers are sensitive personal data.** Decide what we store, why and for how long before saving any of it. M1 stores none.
- **M2: several restrictions together** can leave too few exercises. In that case, send the person to a professional instead of forcing a plan.
- **M4: small dumbbells.** ACSM suggests raising weight by 2 to 10%, but 4 kg to 6 kg is 50%. For light weights, add reps first and use the smallest step available.

## Sources

- [PAR-Q+ 2025](https://eparmedx.com/wp-content/uploads/2025/01/PARQPlus2025Fillable.pdf): the general health questions, and advice to talk to a professional first in pregnancy
- [NHS: exercise in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/exercise/): avoid lying flat for more than a few minutes in later pregnancy
- [NHS: activity guidelines](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/): strength work on at least 2 days a week; see a GP first if you have conditions or concerns
- [ACSM position stand, 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/): 8 to 12 reps, 2 to 3 days a week for novices; add 2 to 10% after beating the target in two sessions running. A newer ACSM update exists and should be checked
- [Harvard Health: strength training and blood pressure](https://www.health.harvard.edu/heart-health/strength-training-and-blood-pressure)
- [Diabetes UK: blood sugar and exercise](https://www.diabetes.org.uk/living-with-diabetes/exercise/blood-sugar-levels)

Set limits, starting weights, "static hold" rules, the 60% figure and which body areas each exercise loads are our own cautious judgement. They are the first things a trainer should check.
