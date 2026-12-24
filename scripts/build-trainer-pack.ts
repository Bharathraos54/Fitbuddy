import { writeFileSync } from 'node:fs'
import { EXERCISES } from '../lib/exercises/library.ts'
import type { Exercise, Pattern } from '../lib/exercises/types.ts'
import { buildPlan, PLAN_TEXT, sessionMinutes } from '../lib/plans/engine.ts'
import { buildSplitPlan } from '../lib/plans/splits.ts'
import { startWeight, withStartWeights, type StartGroup } from '../lib/plans/weights.ts'
import type { Plan, PlanContext } from '../lib/safety/plan-rules.ts'

// Writes docs/trainer-review.md from the live rules, so a trainer checks what the app
// really does. Run again after changing exercises, weights or plans: npm run trainer:pack

const TITLES: Record<Pattern, string> = {
  squat: 'Squats', lunge: 'Lunges and steps', hinge: 'Hips and back of legs', leg_isolation: 'Single leg muscles',
  push: 'Chest and pushing', overhead_push: 'Overhead pushing', pull: 'Back and pulling', arms: 'Arms', core: 'Core', cardio: 'Cardio',
}
const LEVELS = { 1: 'first-timer', 2: 'comfortable with the basics', 3: 'harder' }
const PLACES = { large_gym: 'large gym', small_gym: 'small gym', home_dumbbells: 'home' }
const GROUPS: StartGroup[] = ['light', 'new_man', 'experienced', 'experienced_man']
const find = (id: string) => EXERCISES.find(e => e.id === id)!
const words = (s: string) => s.replace('_', ' ')

function weights(e: Exercise): string {
  if (e.load.kind === 'none') return 'No weight'
  if (e.load.kind === 'assistance') return 'Assisted: the app never sets a number'
  const kg = GROUPS.map(g => startWeight(e, g)).join(' / ')
  return `${kg} kg${e.load.perHand ? ' in each hand' : ''}. Goes up by ${e.load.stepKg} kg`
}

const exercise = (e: Exercise) => `**${e.name}** (${e.equipment}; ${e.places.map(p => PLACES[p]).join(', ')}; ${LEVELS[e.level]})
- [ ] Safe and correct as written
- Start: ${weights(e)}. Range: ${e.target.min}–${e.target.max} ${e.measure}${e.perSide ? ' each side' : ''}
- Cues: ${e.cues.join(' ')}
- Mistakes: ${e.mistakes.join('; ')}. Felt in: ${e.feel}
- Left out for: ${[...e.stress.map(s => `${words(s)} problems`), e.lyingFlat && 'pregnancy (lying flat)', e.staticHold && 'high blood pressure (long hold)'].filter(Boolean).join(', ') || 'nobody'}
- Video: ${e.video ? `https://www.youtube.com/watch?v=${e.video.youtubeId} (${e.video.channel})` : 'none'}
`

const sample = (plan: Plan, group: StartGroup) =>
  withStartWeights(plan, group, find).weeks[1].sessions
    .map(s => `- **${s.name}**, about ${sessionMinutes(s)} minutes: ${s.exercises.map(x => {
      const e = find(x.exerciseId)
      return `${e.name} ${x.sets} × ${x.target.min}–${x.target.max}${x.startKg ? ` at ${x.startKg} kg` : ''}`
    }).join('; ')}`)
    .join('\n')

const base = { place: 'large_gym', daysPerWeek: 3, restrictions: { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false } } as const
const beginner: PlanContext = { ...base, restrictions: { ...base.restrictions, avoidStress: [] }, level: 1 }
const trained: PlanContext = { ...beginner, level: 2, experienced: true }
const patterns = [...new Set(EXERCISES.map(e => e.pattern))]

writeFileSync(new URL('../docs/trainer-review.md', import.meta.url), `# FitBuddy: trainer review

For a qualified personal trainer or health professional. FitBuddy builds 4-week gym plans for adults who are new to the gym, and for people who have trained on and off. **Nobody qualified has checked any of this yet.** Please be blunt: a wrong "fine" could hurt someone.

Reviewer, qualification and date: ______________________

Written by \`npm run trainer:pack\` from the rules the app uses. The full rules are in [safety-rules.md](safety-rules.md).

## 1. Questions we most need answered

Please answer yes, no or what you would change.

1. **Health questions.** With a heart condition, chest pain, dizziness or fainting in the last 12 months, surgery in the last 6 months, pregnancy or a birth in the last 6 months, we give no plan until the person says a professional has agreed. Are those the right conditions and time limits?
2. **Gentle plans** have first-timer exercises only, at most 4 exercises, 2 sets, and up to 60% of our normal weight limit. We give them after that professional yes, for an injury, and for high blood pressure. Is that gentle enough?
3. **Starting weights** are listed below for four groups. Men start higher than women (women's weight ÷ 0.55 for the upper body, ÷ 0.65 for legs), and experienced people 1.5 times higher. The 1.5 is our own estimate. Are any too heavy for a first set done alone?
4. **Adding weight.** We suggest the next weight after someone hits the top of the range on every set in two sessions running, or in one if it felt easy. If the jump is over 20%, they first need 3 extra reps. Is that sensible?
5. **Building up.** Beginners do 2 sets in week 1, then 3. On split plans the first two big exercises go up to 4 sets in weeks 3 and 4. Is that too much for someone who trains on and off?
6. **65 or over:** first-timer exercises only, at our lightest weights. **BMI of 27.5 or more:** supported exercises come first. Is anything missing?
7. **Knee injury:** we leave out exercises marked "knee problems" but still allow every cardio machine. Is that right?
8. **Warm-up:** 5 minutes of easy walking or cycling, then one lighter set of the first exercise. Is that enough?
9. **Training alone:** should any exercise below not be done without someone watching?

## 2. Two example weeks

Week 2, for muscle, in a large gym, 3 days a week.

**New woman, ${PLAN_TEXT.full.title.toLowerCase()}**

${sample(buildPlan('full', beginner)!, 'light')}

**Experienced man, ${PLAN_TEXT.push_pull_legs.title.toLowerCase()}**

${sample(buildSplitPlan('push_pull_legs', trained, { supported: false, fatLoss: false })!, 'experienced_man')}

- [ ] I would be happy for a stranger to follow the beginner’s week alone
- [ ] I would be happy for a stranger to follow the experienced week alone

## 3. All ${EXERCISES.length} exercises

Starting weights are in this order: **new woman / new man / experienced woman / experienced man**. People who prefer not to give their sex get the lighter weight of the two. Anyone at our starting level in the ability check, aged 65 or over, or on a gentle plan gets the first, lightest number.

${patterns.map(p => `### ${TITLES[p]}\n\n${EXERCISES.filter(e => e.pattern === p).map(exercise).join('\n')}`).join('\n')}`)
