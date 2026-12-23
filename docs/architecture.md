# FitBuddy architecture

**Draft, 23 Dec 2026.** Sections 1 and 2 describe the code today. Sections 3 and 4 are a proposal. Nothing in them is built.

**The main rule: the rules own the plan, and the AI only chooses from what the rules allow.** If the AI is wrong, slow or switched off, people still get a safe plan.

## 1. The parts

| Layer | Part | Today | Later |
|---|---|---|---|
| Screens | Onboarding (`app/onboarding`) | Built | |
| | My plan (`app/plan`) | Built: shows the 4 weeks | Weekly view, exercise guide, swaps (M3) |
| | Workout log (`app/workouts`) | From v1: sets, reps, weight | One-tap logging, "easy / just right / hard" (M4) |
| | Weekly check-in | | New: accept a change or keep the plan |
| Server | Build a plan (`api/generate-plan`) | Built: saves nothing | |
| | Save a plan (`api/programs`) | Built: checks everything again, then saves all or nothing | |
| | Log a workout (`api/sessions`) | From v1 | Link each set to the plan and the exercise |
| | Weekly review | | New |
| Rules | Safety rules (`lib/safety/screening.ts`, `lib/plans/body.ts`) | Built | Trainer review |
| | Plan engine (`lib/plans/engine.ts`) | Built | |
| | Plan checks (`lib/safety/plan-rules.ts`) | Built for a first plan | Also check changed plans |
| | Safe swaps (`safeSwaps` in the same file) | Built, not on a screen yet | Used by M3 and the agent |
| | Progression | | New: when to add weight (M4) |
| Services | Claude (`lib/plans/ai-client.ts`) | One call, picks exercises. Works, but switched off | Second call for the weekly review |
| | Supabase | Accounts, plans, limits, logs | Plan change history |
| | Vercel | Hosts the app | |

## 2. How a plan is made today

```mermaid
flowchart TD
  A[Person answers 5 steps, no account needed] --> B[Safety rules check health, age, height, weight]
  B -->|Not safe to start| S[Stop: get advice first]
  B --> C[Rules filter the exercise library]
  C -->|Nothing sensitive affects the plan| D[Claude picks one exercise per slot]
  C -->|Something does, or AI is off| E[Standard picks]
  D -->|Fails, refuses, or over 15 seconds| E
  D --> F[Rules set sets, reps, weights and days, then check the plan]
  E --> F
  F --> G[Person sees the plan]
  G --> H[Signs up, plan is checked again and saved]
```

**The AI step is switched off for the first testers** (`AI_PLANS=on` turns it on). In one real test on 23 Dec 2026 it took 2.9 seconds, cost about 2.6 cents, and changed 3 of the 10 exercises in the two main strength sessions. One test can't show whether that was better.

This is a workflow with one AI step, not an agent. Nothing learns from what the person does next.

## 3. The proposed agent: a weekly coach

```mermaid
flowchart TD
  A[Person logs the week] --> B[Rules work out the facts and list the safe changes]
  B -->|Health, age or size limits apply| R[Standard change with a ready-written reason]
  B --> C[Claude chooses from the list and explains why]
  C -->|Fails or not on the list| R
  C --> D[Rules check the whole new plan]
  R --> D
  D --> E{Person decides}
  E -->|Accept| F[Save the new plan, the change and the reason]
  E -->|Keep| G[Save that they said no]
  F --> A
  G --> A
```

| Question | Who answers it |
|---|---|
| Is this exercise safe for this person? | Rules |
| Is this person ready for more weight, and how much? | Rules |
| Which of the safe changes would help most this week? | Claude |
| How do we explain it kindly and simply? | Claude |
| Does the plan change? | The person, always |

**Safe changes to choose from:** keep the plan, add the smallest weight step, repeat a weight, an easier, harder or "machine busy" swap, a lighter week, fewer days, or shorter sessions.

**What Claude would see:** goal, days, sessions done, sets against target, easy or hard ratings, and the list of safe changes. Never names, emails, health answers, limits, age, height or weight. People with limits get standard changes, as they do today, because even the filtered list could hint at a health condition.

**How to build it:** one bounded call a week, started by our own code, on the same Claude API we use now. It does not need a hosted agent platform. A chat coach that chooses its own steps might, so decide that when we get there.

**Which model:** decide with a test set of example weeks. Try the cheaper models first.

## 4. What has to change, and when

| When | Change | Why the agent needs it |
|---|---|---|
| **M3** | Weekly view and swaps | People need to follow the plan before we can adapt it |
| **M4** | Save an exercise ID with each set | Sets only store a name today, so a renamed exercise loses its history |
| **M4** | Save easy / just right / hard | It's the main signal, and nothing records it today |
| **M4** | Save the unit: reps, seconds or minutes | Today the unit is squeezed into the name, e.g. "Plank (seconds)" |
| **M4** | Keep workouts linked to the plan they came from | A new plan deletes the old plan's routines, which breaks the link |
| **M4** | Progression rules | They create the list of safe changes |
| **M4** | A second mode for the plan checks | They cap weights at beginner starting levels, so a heavier plan would be rejected |
| **After the MVP** | Plan change history | To show why the plan changed, undo it, and measure what helps |
| **After the MVP** | Weekly review, check-in screen, usage cap | The agent itself |
| **After the MVP** | Test set of example weeks | To know the AI beats the rules on their own before we switch it on |
| **Later** | Reminders, chat coach, long-term memory, voice | Only once the weekly coach helps people finish sessions |

**Build the weekly review with rules only first, then add Claude.** We get a working coach sooner, a safe fallback, and something to compare the AI with.

## 5. Decision

**23 Dec 2026: the weekly coach comes after the first version (the MVP), at a time Bharath will confirm.** The [locked scope](mvp-scope.md) doesn't change. The M3 and M4 changes above still go ahead, because the MVP's own progression and dashboard need them. Everything marked "After the MVP" waits.
