# Teardown: Gymifi (raw notes, hands-on, 22 Dec 2026)

Persona: brand-new beginner, gym, 3 days a week, goal "build muscle". Tested on iOS (UK App Store) by Bharath.

## Onboarding walkthrough (a 7-step progress bar)

| Step | Screen(s) | Observation |
|------|-----------|-------------|
| 0 | Log in or sign up → **Google sign-in first** | Opposite of Fitbod: account before any value |
| 1 | Height (a ruler/meter picker), weight, date of birth, gender | **Beautiful picker UX.** But "step 1" is really 4 screens, so the progress bar undercounts and the flow feels longer than promised |
| 2 | Goal: lose fat, build muscle, stay fit, get stronger, get toned | **Each tile has a short explainer video** (e.g. "muscle is built, not found: lift a little heavier over time, eat a little extra, real size takes time"). This teaches the beginner, which Fitbod lacked. The goals overlap, and it's single-select |
| 3 | Diet: vegetarian or non-vegetarian | India-aware; points to nutrition |
| 4 | Home or gym | Equipment context (less granular than Fitbod's equipment list) |
| 5 | Pick days (Mon–Sun) | You must pick **at least 3 days** to see split suggestions |
| 6 | Suggested splits that change with the number of days. For 3 days: full body, full body + cardio (2 lifting + 1 cardio), push/pull/legs | **The beginner has to choose the split.** This is the decision fatigue the trainer warned about. Is any option marked "recommended"? (To check) |
| 7 | Activity level (mostly sitting, on your feet, physical work) + **health conditions** (diabetes, PCOS/PCOD, thyroid, high BP…) | Good safety screen with India-relevant conditions. Stronger than Fitbod's |
| — | "Setting you up…" → **stalled and didn't complete** | **Failure at the final step**, after all that effort. Reopening kept the answers. Retry later |

## Findings so far

**Strengths to learn from:**
- **Explains while it asks:** the goal explainer videos build understanding and confidence.
- Polished input UX (the height meter) and a progress bar.
- Health-condition screen (PCOS, thyroid, diabetes, BP) and diet preference, both relevant to the Indian market.
- Split options adapt to the number of days.

**Weaknesses and opportunities:**
- Sign-up wall before any value.
- The progress bar is misleading (step 1 is 4 screens).
- It makes the beginner choose a training split, when a beginner can't judge one. **FitBuddy should recommend one default and explain why.**
- Overlapping goals (build muscle, get stronger, get toned) with single-select.
- **Reliability:** the plan generation stalled at the last step.

## Still to see (after a retry)

- The generated plan: does it explain why?
- How exercises are taught
- Set logging
- Progression cues
- Swaps
- Paywall and price
