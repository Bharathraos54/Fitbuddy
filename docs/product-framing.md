# FitBuddy: Problems → Solutions → Journey → Metrics → Trade-offs

Draft v0.1, 22 Dec 2026. Builds on [discovery.md](discovery.md) (problem, segments, friction map) and feeds [mvp-scope.md](mvp-scope.md).

Primary user: **Segment A**, a time-poor professional who is new to the gym (aged 20–35, India or UK), training 3 days a week.

---

## 1. Sub-problems, prioritised

Ranked by **how likely each one is to cause quitting** × **how badly competitors handle it**.

| # | Sub-problem (user's words) | Severity | Competitor gap | MVP? |
|---|---|---|---|---|
| **P1** | "I don't know what to do when I walk in." (decision fatigue) | High: the earliest drop-off | Partly solved (Fitbod, Cult.fit), but behind paywalls, sign-up walls or buried UI | ✅ Solve first |
| **P2** | "I'm not sure I'm doing it right." (form and safety doubt) | High: fear and injury | Videos exist, but no cues, mistakes or "what you should feel" | ✅ Solve first |
| **P3** | "I can't tell if I'm improving, or when to go heavier." (invisible progress) | High: kills motivation in weeks 2–4 | Fitbod progresses automatically but doesn't explain; others barely do it | ✅ Solve first |
| **P4** | "Getting started is a hassle." (setup friction: forms, paywall, jargon) | Medium: a drop-off before value | Fitbod's ~15 screens plus a card; Gymifi's sign-up first and a stall | ✅ Solve first |
| **P5** | "I missed a week and gave up." (no accountability or re-entry) | Medium to high: a later drop-off | No one handles it well | ⚠️ Light version only (weekly streak, "welcome back") |
| **P6** | "My diet doesn't match my training." | Medium | HealthifyMe and Gymifi touch on it | ❌ Phase 3 |
| **P7** | "Typing at the gym is annoying." (logging friction) | Low to medium | Fitbod and Hevy are tap-based | 🧪 Voice experiment (P1 flag) |

**Not solving yet:** live form correction (camera), human coaching, and social accountability.

---

## 2. Solutions mapped to sub-problems

| Sub-problem | Solution | How we know it worked |
|---|---|---|
| P1 Decision fatigue | **One recommended plan with its reason, plus 2 alternatives behind a link.** Full-body A/B for 3 days, a "Today" screen, and a warm-up included | % who start workout 1 within 48 h of onboarding |
| P2 Form doubt | **Exercise guide:** 3 cues, 2 common mistakes, "what you should feel", an image, and swaps (easier, harder, machine busy). Vetted library only | Guide opens per session; "I know what to do" score rises |
| P3 Invisible progress | **Explained progression:** "You hit 3×12 at 20 kg twice, so try 22.5 kg." Strength line per lift; a week 1 → week 4 summary | % of users who accept a weight increase; W4 retention |
| P4 Setup friction | **About 90-second onboarding:** goal, ability check, days, gym type, safety. Plan shown before sign-up. No paywall | Onboarding completion %; time to first plan |
| P5 Missed weeks | **Weekly streak** (3 per week, not daily) and a "welcome back" lighter session after a gap | Return rate after a missed week |
| Safety (cross-cutting) | Safety screen, library-only AI, safe ranges validated, fallback plan, "I'm not sure, check with a professional" | 0 unsafe plans; fallback rate |

---

## 3. User journey (MVP, Segment A)

```
Discover → Onboard (≈90 s) → See plan → Sign up → Day 1 at the gym → Log & learn → Progress → Week 4 milestone
```

| Stage | What the user does | What FitBuddy shows | Feeling we want | Risk |
|---|---|---|---|---|
| **1. Discover** | Hears from a friend, Reddit or Instagram; opens the PWA link | "Your first 4 weeks at the gym, planned and explained. Free." | "This is for people like me" | Looks like every other app |
| **2. Onboard** | Taps goal → ability check (push-ups, squats, plank) → days (3 recommended) → gym type → safety screen | Plain words; a progress bar that is honest; a "why we ask" line on each screen | "Quick, and it gets me" | Safety flag means a softer plan or "see a professional" |
| **3. See plan** | Views week 1 *before* creating an account | Week strip, Today: Full Body A, 45 min, a "why this plan" card | "I could actually do this" | — |
| **4. Sign up** | Google or email, to save the plan | — | "Worth saving" | Drop-off (measure it) |
| **5. Day 1 at gym** | Opens Today, warm-up, first exercise | Exercise guide: cues, mistakes, "you should feel it in…", swap if the machine is busy | "I know what I'm doing" | Gym intimidation; phone friction |
| **6. Log & learn** | Taps to log each set; rates "how did that feel?" | Pre-filled sets, big buttons, rest timer | "Easy, not a chore" | Forgets to log |
| **7. Progress** | Sessions 2–8 | "Ready for more: 22.5 kg next time, here's why"; weekly streak 2/3 → 3/3 | "I'm getting stronger" | A missed week |
| **8. Week 4 milestone** | Finishes week 4 | Summary: sessions, strength gains, "I know what to do" re-rating, next 4-week block | "I'm a gym person now" | Here is the future moment to ask about paying |

---

## 4. Metrics

**North star:** % of new users who complete **8+ sessions within 28 days** (the habit threshold).

**Funnel (each stage of the journey):**

| Stage | Metric | Initial target (gut-check, refine with data) |
|---|---|---|
| Onboard | Onboarding completion | ≥ 80% |
| See plan → Sign up | Sign-up after seeing the plan | ≥ 60% |
| Day 1 | First session logged within 7 days | ≥ 50% of sign-ups |
| Weeks 1–2 | ≥ 2 sessions in week 1; W2 retention | ≥ 40% |
| Week 4 | **8+ sessions in 28 days** (north star) | ≥ 25% |

**Quality and trust:**
- "I know what to do at the gym": a 1–5 self-rating at signup and at week 4. Target: +1.5 points.
- Acceptance of weight-increase suggestions. Target ≥ 60%, which signals trust in the explanations.
- Exercise guide views per session.

**Guardrails (must not get worse):**
- 0 plans outside safe ranges.
- AI failure or fallback rate < 5%.
- Injury or pain reports (a "this hurts" button), reviewed weekly.
- AI cost per user per month (cap it).

**Events to instrument:** `onboarding_started/completed`, `safety_flagged`, `plan_viewed`, `plan_options_opened`, `plan_switched`, `dashboard_viewed`, `signup_completed`, `session_started/completed`, `set_logged`, `guide_opened`, `swap_used`, `progression_shown/accepted`, `confidence_rated`.

---

## 5. Trade-offs we're making (deliberately)

| We choose… | Over… | Why | What we give up / risk |
|---|---|---|---|
| **A recommended default, with 2 alternatives one tap away** | A single plan with no choice, or an open list of splits | Seeing the reason and the alternatives builds confidence; the default still avoids decision fatigue (P1) | Some users may stall comparing. Track how many open the options, switch, or drop off there |
| **Fewer inputs plus an ability test** | Detailed profiling (15 screens) | Speed to value; ability beats self-rating | Less personalised at the start; we adapt from logged data instead |
| **Plan before sign-up, no paywall** | Early monetisation (Fitbod's model) | Our edge is trust and access; the target users are price-sensitive | No revenue in the MVP; we must prove retention first |
| **Vetted exercise library + rules-based progression** | Free-form AI generation | Safety and correctness; the trainer's "beginner paradox" | Less variety; we need content effort and a trainer review |
| **AI for planning and explaining only** | AI everywhere (chat coach, diet, form) | A smaller surface to get right; lower cost and risk | Less "wow"; fewer AI headlines |
| **Explaining "why"** | Silent automation (Fitbod) | Builds trust *and* learning (fixes passive dependence) | More content and UI to maintain; it could feel wordy |
| **Weekly streak** | Daily streaks | Rest days matter in strength training; avoids guilt spirals | A weaker hook than daily habits |
| **Tap-first, voice as an experiment** | A voice-first app | Gyms are noisy; beginners are self-conscious; voice is unproven | We might under-invest in a real differentiator. We test it in M6 |
| **Workouts only; diet later** | Workout + diet together | Focus on the earliest drop-off; diet is a separate hard problem | Users wanting a full transformation look elsewhere for now |
| **PWA (web)** | Native iOS/Android apps | Ship fast, one codebase, no app-store review | Weaker push notifications on iOS; less app-store discovery |

---

## 6. Next

1. Agree on this framing (sub-problems, journey, metrics, trade-offs).
2. Lock the MVP scope ([mvp-scope.md](mvp-scope.md)) and its open decisions (voice timing, exercise library source, first market).
3. Prototype the journey: clickable flows for stages 2–7.
4. Run the 5–8 interviews ([interview-guide.md](interview-guide.md)) with the prototype.
5. Build milestones M1–M5.
