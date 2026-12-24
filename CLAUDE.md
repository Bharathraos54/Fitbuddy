# Gym & Diet Tracker — Claude Project Memory

## What this app is
FitBuddy — a mobile-first web app (installable PWA) for tracking gym workouts, diet,
and fitness goals. Target users: **gym beginners** who don't know what to do; the
rule-based 4-week starter plan (onboarding → `/api/generate-plan`; AI picks are off unless `AI_PLANS=on`) is the core hook.

## Tech Stack
- **Framework:** Next.js (App Router) with TypeScript
- **Styling:** Tailwind CSS
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth. Google for everyone; email sign-in only for accounts made before that, with no email sign-up
- **Food data:** Open Food Facts API (free, no key needed)
- **Deployment:** Vercel (when ready)

## Project Structure
```
gym-diet-tracker/
├── app/                  # Next.js App Router pages
│   ├── page.tsx          # Redirects to the plan (home for now)
│   ├── plan/             # Home: this week and the next session
│   ├── workout/[week]/[position]/  # Guided workout: guide, set logging, swaps
│   ├── account/          # Sign out, install steps. Delete button is built but hidden (needs migration 006)
│   ├── auth/callback/    # Back from Google, or from an emailed link; reset-password/ comes next
│   ├── privacy/          # Keep this true when data use changes
│   ├── progress/         # Dashboard: weekly goal, 4-week goal, weights
│   ├── diet/             # v1 screen, redirected to /plan in next.config.ts
│   └── api/              # API route handlers
├── components/           # Reusable React components
├── lib/                  # Supabase client + utilities
└── CLAUDE.md             # This file
```

## Data Model (Supabase tables)
- `routines` — v1 templates. Nothing reads or writes them now
- `routine_exercises` — exercises within a routine
- `workout_sessions` — one per planned session (program, week, position), with that day's swaps
- `session_sets` — logged sets, by library exercise id. `reps` counts whatever `measure` says. `feel` is easy, right or hard; the last set's value counts
- `meal_plans` — saved meal plan templates
- `meal_plan_items` — individual meals in a plan
- `meal_logs` — daily food entries
- `strength_goals` — v1, unused
- `workout_freq_goals` — target days per week
- `user_profiles` — goal, days, place, start level, age, height, weight, gender (starting weights only, never sent to the AI) + `onboarding_completed`
- `programs` — the 4-week plan (jsonb, checked by `lib/safety/plan-rules.ts`)
- `health_limits` — sensitive: what a plan must avoid. Never store or log raw health answers, or send them to the AI
- `ai_usage` — daily cap on AI plans

`lib/plans/splits.ts` holds the split plans for people who have trained before; `engine.ts` the beginner plans. Starting weights come from `lib/plans/weights.ts` (sex and experience), and never from the AI.

When to add weight is worked out by `lib/workouts/progression.ts`, never stored in the plan.

Schema and RLS policies live in `supabase/schema.sql`, then `supabase/migrations/` in order.

## Coding Conventions
- Use TypeScript everywhere — no plain `.js` files
- Use `async/await` not `.then()` chains
- Keep components small — one responsibility per component
- API routes live in `app/api/[resource]/route.ts`
- Supabase in server code / API routes: `import { createClient } from '@/lib/supabase-server'` (async)
- Supabase in client components: `import { createClient } from '@/lib/supabase'`
- All Tailwind — no external CSS files unless absolutely needed

## v1 Scope (what we are building now)
- [ ] Dashboard with daily summary
- [ ] Workout routines (create, edit, start session)
- [ ] Workout session logger (sets, reps, weight)
- [ ] Meal plan viewer + daily meal logging
- [ ] Food search via Open Food Facts API
- [ ] Strength goals tracker
- [ ] Workout frequency / streak tracker

## Out of scope for v1
- Macro tracking (protein/carbs/fat)
- Progress charts (v2)
- Notifications / reminders
- Social features
- Wearable integrations

## Claude Code Features Used in This Project
- **CLAUDE.md** — this file, persistent project memory
- **Hooks** — set up in `.claude/hooks/` (auto-format on save)
- **MCP servers** — `.mcp.json` → `mcp/food-server.mjs` (Open Food Facts)
- **Sub-agents** — for parallel feature building in later phases

## Current Phase
v1 features are built. Now turning it into a product for gym beginners:
- **Phase 0 (done):** installs, builds, runs and deploys (PR #1)
- **Next: the MVP.** Scope is locked in `docs/mvp-scope.md`, built as milestones M1-M6,
  one PR each. It overrides the v1 scope lists above where they differ.
- Product context: `docs/discovery.md`, `docs/product-framing.md`
