# FitBuddy architecture

**Draft, 23 Dec 2026.** Sections 1 and 2 describe the code today. Sections 3 and 4 are a proposal. Nothing in them is built.

**The main rule: the AI may write a plan, but code decides whether anyone sees it.** If the AI is wrong, slow or switched off, people still get a safe plan.

## 1. The parts

| Layer | Part | Today | Later |
|---|---|---|---|
| Screens | Onboarding (`app/onboarding`) | Built | |
| | My plan (`app/plan`) | Built: this week, the next session, the 4 weeks | |
| | My progress (`app/progress`) | Built: weekly goal, 4-week goal, weights | Coaching messages |
| | Guided workout (`app/workout`) | Built: exercise guide, set logging, swaps for the day, "How did that feel?" | |
| | Weekly check-in | | New: accept a change or keep the plan |
| Server | Build a plan (`api/generate-plan`) | Built: saves nothing | |
| | Save a plan (`api/programs`) | Built: checks everything again, then saves all or nothing | |
| | Log a workout (`api/sessions`) | Built: every set is tied to the plan and the exercise | |
| | Weekly review | | New |
| Rules | Safety rules (`lib/safety/screening.ts`, `lib/plans/body.ts`) | Built | Trainer review |
| | Plan engine (`lib/plans/engine.ts`) | Built | |
| | Plan checks (`lib/safety/plan-rules.ts`) | Built for a first plan | Also check changed plans |
| | Safe swaps (`safeSwaps` in the same file) | Built, used by the guided workout | Used by the agent |
| | Progression (`lib/workouts/progression.ts`) | Built: when to add weight, and why | Trainer review |
| | Plan quality (`lib/plans/quality.ts`) | Built: balance, order, length, weekly sets | Trainer review |
| Services | Claude (`lib/plans/ai-client.ts`) | Writes the recommended plan's sessions, with one retry. Built, switched off, not yet tried with the real AI | Second call for the weekly review |
| | Supabase | Accounts, plans, limits, logs | Plan change history |
| | Vercel | Hosts the app | |

## 2. How a plan is made today

```mermaid
flowchart TD
  A[Person answers 5 steps, no account needed] --> B[Safety rules check health, age, height, weight]
  B -->|Not safe to start| S[Stop: get advice first]
  B --> C[Rules filter the exercise library]
  C --> E[Rules build the standard plans]
  E -->|Health question ticked, or AI is off| G
  E -->|Otherwise| D[Claude writes the recommended plan]
  D --> F{Code checks safety and quality}
  F -->|Breaks a rule| R[Claude gets the problems and one retry]
  R --> K{Code checks again}
  F -->|Passes| G
  K -->|Passes| G
  K -->|Fails, refuses, or over 25 seconds in total| T[Standard plan]
  T --> G[Person sees the plan]
  G --> H[Signs up, plan is checked again and saved]
```

**The AI step is switched off for the first testers** (`AI_PLANS=on` turns it on).

**Why the AI writes the plan now (23 Dec 2026).** The first version only let the AI pick one exercise per slot. In one real test it changed 3 of 10 exercises, for 2.9 seconds and about 2.6 cents. It could never do much more than copy the standard plan. We also want to serve other people later, such as experienced lifters, and can't hand-write a plan for each. So the AI designs the sessions, with the rules as context, and code checks the result. Beginners come first. Each new persona needs its own limits, exercises and test set.

**It stays off until it beats the standard plans** in the test in [evals/beginner-plans](../evals/beginner-plans/README.md).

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
| **M3, done** | Weekly view and swaps | People need to follow the plan before we can adapt it |
| **M3, done** | Save an exercise ID with each set | A renamed exercise keeps its history |
| **M4, done** | Save easy / just right / hard | It's the main signal |
| **M3, done** | Save the unit: reps, seconds or minutes | A 30-second plank is not 30 reps |
| **M3, done** | Keep workouts linked to the plan they came from | Old workouts still make sense after a new plan |
| **M4, done** | Progression rules | They create the list of safe changes |
| **After the MVP** | A second mode for the plan checks | Not needed in M4: heavier weights are suggested from the logs, and the saved plan never changes. The coach will change plans, so it will need this |
| **After the MVP** | Plan change history | To show why the plan changed, undo it, and measure what helps |
| **After the MVP** | Weekly review, check-in screen, usage cap | The agent itself |
| **After the MVP** | Test set of example weeks | To know the AI beats the rules on their own before we switch it on |
| **Later** | Reminders, chat coach, long-term memory, voice | Only once the weekly coach helps people finish sessions |

**Build the weekly review with rules only first, then add Claude.** We get a working coach sooner, a safe fallback, and something to compare the AI with.

## 5. Decision

**23 Dec 2026: the weekly coach comes after the first version (the MVP), at a time Bharath will confirm.** The [locked scope](mvp-scope.md) doesn't change. Everything marked "After the MVP" waits.
