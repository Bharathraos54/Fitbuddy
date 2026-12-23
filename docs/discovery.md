# FitBuddy — Product Discovery (v0.1, Dec 2026)

Working draft. Everything here is a hypothesis until user interviews confirm it.

## 1. Problem statement

People aged roughly 20–35 who want to get fitter will pay for a gym membership but not for a personal trainer (about £45–50 a session in the UK, ₹12k–30k a month in Indian metros). So they arrive at the gym without a plan. They copy routines from YouTube, friends or a trainer's five-minute intro, and are never sure whether what they are doing is right, safe, or working. They don't progress, they don't track, motivation fades, and many stop going within a few months.

**One line:** *Motivated beginners have access (a gym) but not direction (a plan they trust), and the gap between the two kills their habit.*

The core pain is not "no plan exists": free plans are everywhere. It is **no confidence**:
- Is this plan right for *me*?
- Am I doing this exercise correctly?
- Am I making progress?
- What should I do next?

## 2. User segments

| # | Segment | Example | Distinct need | MVP priority |
|---|---------|---------|---------------|--------------|
| A | **Time-poor professional beginner** | 26-year-old IT engineer in Bangalore or London, just joined a gym | A plan that fits 3–4 short sessions a week; no thinking needed at the gym | **Primary** |
| B | **Student on a budget** | 21-year-old with a college or cheap gym membership | Free or very cheap; social and progress motivation | Secondary |
| C | **Lapsed restarter** | 32-year-old who quit before and wants to restart | Gentle on-ramp, rebuilding confidence, avoiding injury | Later |

Out of scope for now: experienced lifters (well served by Hevy and Strong), people with medical conditions (safety risk), and home or no-gym users.

## 3. Motivations (jobs to be done)

- **Functional:** "Tell me exactly what to do today, and how, so I don't waste my gym time."
- **Emotional:** "I want to feel I know what I'm doing, not lost or judged on the gym floor."
- **Progress:** "Show me I'm getting stronger, or I'll lose interest."
- **Identity:** "I want to become someone who goes to the gym consistently and looks fit."

**Why beginners drop off (to validate):**
1. Unsure what to do.
2. Unsure about form, with fear of injury.
3. No visible progress.
4. Life gets in the way and they miss sessions.
5. Boredom.

FitBuddy's MVP should attack the first three directly.

## 3b. Motivation vs friction map (v0.2, after the teardowns)

People already have the motivation; frictions pull against it. FitBuddy's job is to remove friction, not to add motivation.

| Stage | Motivation pulling them forward | Friction pulling them back | Evidence | What FitBuddy does |
|---|---|---|---|---|
| **Join** | "I want to look and feel fit"; health worries; an event | Trainers cost £45–50 a session or ₹12k–30k a month | PT price research | Free coach-like guidance |
| **First visits** | Fresh energy | **Decision fatigue**: what to do, how many sets and reps, which weight. The gym feels intimidating | Trainer review (V2): "consistency dies in confusion" | One recommended plan by default, with 2 alternatives one tap away |
| **Getting a plan** | Wants a "proper" plan | Apps ask 7–15 questions, sign-up walls, **paywalls before value** (Fitbod $99.99/yr, card required), jargon (push/pull/lower) | Fitbod and Gymifi hands-on | About 90 s of onboarding; no paywall before workout 1; plain words |
| **Doing the exercise** | Wants to do it right | **"Am I doing this correctly?"** Fear of injury or looking silly. Video alone isn't enough | Cult.fit video creator took screenshots to a trainer; V2 | Cues, common mistakes, "what you should feel", swaps |
| **Weeks 2–4** | Early wins | **No visible progress**; not knowing when to go heavier; boredom | V2: "motivation drops quickly without results"; Fitbod's progression is a black box | Explained progression, strength lines, weekly streak |
| **Life happens** | Identity: "I'm a gym person now" | A missed week leads to guilt, then quitting. "The app doesn't care" | V2: accountability gap | Weekly (not daily) streak, a gentle "welcome back" plan |

**Problem statement (v0.2):**
> Motivated beginners aged 20–35 join a gym but can't afford a trainer. Without one, they face a chain of frictions: too many decisions, plans hidden behind forms and paywalls, uncertainty about form, and no visible progress. Each friction drains motivation until they quit. Existing apps solve "generate a workout" but not "make me confident I'm doing the right thing and getting better".

**Segments (unchanged):** A) time-poor professional beginners (primary), B) students on a budget, C) lapsed restarters (later).

**The riskiest friction to validate:** is it decision fatigue and form uncertainty (we assume yes), or simply time and energy after work? If it's time, the product shifts towards shorter sessions and scheduling, not explanation.

## 4. Competitive landscape

| Product | Model | Price (indicative; verify on store) | Strength | Gap for our user |
|---------|-------|-------------------------------------|----------|------------------|
| **Fitbod** | AI-generated workouts | ~$15.99/mo, ~$95.99/yr | Strong adaptive algorithm | Assumes you know the exercises; US-priced; little hand-holding |
| **Caliber** | Free AI plan, paid human coach | Free; coached tiers ~$149–200/mo | Credible, strength-focused | Coaching tier unaffordable for this segment |
| **Future** | Human coach via app | ~$199/mo | Real accountability | Priced like a PT |
| **Hevy / Strong** | Workout logger | Hevy Pro ~$5.99/mo or ~$40/yr | Great tracking | You bring your own plan; no guidance |
| **HealthifyMe / Cult.fit** (India) | Diet-led or class-led | Varies | Big brands, Indian diet | Not built around structured gym progression for beginners |
| **Gymifi, Gain, FitTrain, Lyfta** | Beginner AI planners | Freemium | Similar pitch to ours | Crowded and undifferentiated: this is the real threat |

**Takeaway:** "AI workout plan" by itself is a commodity. The open space is:
- a **beginner-confidence** product (form guidance, a "why this exercise", safe progression and reassurance),
- priced for **India and the UK** (for example ₹199–299 or £3–5 a month),
- with diet that fits the plan (Indian veg and non-veg) added in Phase 2.

## 5. Positioning hypothesis

> **FitBuddy is the gym buddy for beginners who can't afford a trainer.** It gives you a plan made for you, shows you how to do every move, and tells you when you're ready for more.

Possible differentiators to test:
- **Confidence layer:** a short form cue, a video or GIF, and common mistakes for every exercise; "what you'll feel"; safe alternatives.
- **Coach-like progression:** "You hit 3×10 at 20 kg twice, so try 22.5 kg." Clear next steps instead of raw logs.
- **Explain-why AI:** every plan change says why. The AI never guesses: if unsure, it says so.
- **Local fit:** INR or GBP pricing, Indian diet in Phase 2, gyms with typical equipment.

## 6. Phases (draft)

| Phase | Goal | Scope |
|-------|------|-------|
| **0 ✅** | Working base | Done: app runs, deploys and is tested |
| **1: Discovery and validation** | Confirm the problem before building more | 8–10 interviews (segments A and B), a competitor teardown of Fitbod and one beginner app, user flows and a clickable prototype |
| **2: Beginner MVP** | First 4 weeks of gym habit | Safe onboarding (goals, days, equipment, injuries screen), AI starter plan with guardrails, exercise guide (form cues), session logging, simple progression suggestions, weekly streak |
| **3: Retention and diet** | Keep users past month 1 | Diet plan matched to goals (Indian veg and non-veg), progress insights, reminders, plan refresh every 4–6 weeks |
| **4: Monetisation** | Test willingness to pay | Freemium: free plan plus logging; paid for adaptive progression, diet and insights |

## 7. AI safety principles (draft, to harden later)

1. **No medical advice.** Screen for injuries, conditions and pregnancy at onboarding, and route those users to "see a professional".
2. **Conservative by default.** Beginner loads start light, and progressions are small and evidence-based.
3. **Only established exercises and guidance.** Generate plans from a vetted exercise library, not free-form invention.
4. **Say "I'm not sure".** The AI declines or defers rather than guessing about health.
5. **Explain every recommendation**, so users can judge it.
6. **Diet:** general guidance only. No extreme deficits and no supplement pushing.

## 8. Riskiest assumptions to test in interviews

1. Beginners' main blocker is lack of confidence and direction, not time or motivation.
2. They'd trust an AI plan if it explains itself and shows form.
3. They'd log workouts in-app during a session.
4. Some will pay about ₹200–300 or £3–5 a month after a free period.
5. Diet integration matters enough to pull them in, rather than being a nice-to-have.

## 9. Success metrics (MVP)

- **North star:** % of new users who complete **8+ sessions in their first 4 weeks**.
- **Supporting:** onboarding completion, week-1 sessions, week-4 retention, "I know what to do at the gym" (self-rated, before and after).

## Sources

- UK PT pricing: [Whito](https://whito.co.uk/fitness/gym-and-personal-trainer-prices-uk/), [REPs UK](https://repsuk.org/resources/personal-trainer-cost-uk-2026)
- India PT pricing: [magicpin](https://magicpin.in/blog/personal-trainer-fees-savings), [UrbanPro Bangalore](https://www.urbanpro.com/bangalore/personal-trainer/mahadevapura)
- Fitbod: [App Store](https://apps.apple.com/app/id1041517543)
- Caliber and Future: [Fortune](https://fortune.com/article/best-online-personal-trainers/), [Trainwell](https://www.trainwell.net/blog/best-future-app-alternatives-in-2026-apps-with-real-human-coaches)
- Hevy: [Subger](https://subger.com/en/service/hevy-pro) (unverified)
- Gymifi: [App Store](https://apps.apple.com/app/id6774939599)
