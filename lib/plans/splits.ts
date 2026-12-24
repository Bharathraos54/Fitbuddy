import { EXERCISES, getExercise } from '../exercises/library.ts'
import type { Exercise } from '../exercises/types.ts'
import {
  allowedExercises, checkPlan, LIMITS,
  type Plan, type PlanContext, type PlannedExercise, type Problem,
} from '../safety/plan-rules.ts'
import type { Days, Goal } from './answers.ts'
import { OWN_WEIGHT, prescribe, sessionMinutes, sizeOrder, SPLIT_TYPES, type PlanOption, type SplitType } from './engine.ts'

// Plans for people who have trained on and off and know the main exercises. Each session
// trains different muscles. The AI may choose the split and write the sessions; these
// rules build the standard version and check both. The numbers are our own judgement:
// a trainer still has to review them.

// ─── Muscles ─────────────────────────────────────────────────

export type Muscle =
  | 'chest' | 'shoulders' | 'rear shoulders' | 'back' | 'biceps' | 'triceps'
  | 'front thighs' | 'glutes and back of thighs' | 'calves and hips' | 'core' | 'cardio'

const REAR = new Set(['face-pull', 'rear-delt-fly'])
const BACK_OF_LEGS = new Set(['seated-leg-curl', 'lying-leg-curl'])

export function muscleOf(e: Exercise): Muscle {
  switch (e.pattern) {
    case 'push': return 'chest'
    case 'overhead_push': return 'shoulders'
    case 'pull': return REAR.has(e.id) ? 'rear shoulders' : 'back'
    case 'arms': return e.id.includes('triceps') ? 'triceps' : 'biceps'
    case 'squat':
    case 'lunge': return 'front thighs'
    case 'hinge': return 'glutes and back of thighs'
    case 'leg_isolation':
      return BACK_OF_LEGS.has(e.id) ? 'glutes and back of thighs' : e.id === 'leg-extension' ? 'front thighs' : 'calves and hips'
    default: return e.pattern
  }
}

/** Fine for a first-timer, but no challenge for someone who has trained for months. */
const TOO_EASY = new Set(['wall-push-up', 'bodyweight-good-morning', 'bodyweight-squat'])
export const splitExercises = (ctx: PlanContext) => allowedExercises(ctx).filter(e => !TOO_EASY.has(e.id))

// ─── Sessions ────────────────────────────────────────────────

type Focus = {
  name: string
  /** One exercise from each group. */
  needs: Muscle[][]
  /** Allowed as well. Cardio is handled apart. */
  may: Muscle[]
  /** For the standard version, most important first: the muscle, then the exercises to prefer. */
  standard: [Muscle, ...string[]][]
}

const FRONT: Muscle = 'front thighs'
const HIND: Muscle = 'glutes and back of thighs'
const SMALL_LEGS: Muscle = 'calves and hips'
const LEGS_NEED: Muscle[][] = [[FRONT], [HIND]]
const UPPER_NEED: Muscle[][] = [['chest'], ['back'], ['shoulders']]
const UPPER_MAY: Muscle[] = ['rear shoulders', 'biceps', 'triceps', 'core']
const FULL_NEED: Muscle[][] = [[FRONT, HIND], ['chest', 'shoulders'], ['back']]
const FULL_MAY: Muscle[] = ['rear shoulders', 'biceps', 'triceps', SMALL_LEGS, 'core']

export const FOCUS = {
  full_a: {
    name: 'Full body A', needs: FULL_NEED, may: FULL_MAY,
    standard: [
      [FRONT, 'leg-press', 'goblet-squat'], ['chest', 'dumbbell-bench-press', 'dumbbell-floor-press'],
      ['back', 'seated-cable-row', 'one-arm-dumbbell-row'], [HIND, 'seated-leg-curl', 'glute-bridge'], ['core', 'plank', 'dead-bug'],
    ],
  },
  full_b: {
    name: 'Full body B', needs: FULL_NEED, may: FULL_MAY,
    standard: [
      [HIND, 'dumbbell-romanian-deadlift'], ['shoulders', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press'],
      ['back', 'lat-pulldown', 'one-arm-dumbbell-row'], [FRONT, 'leg-extension', 'step-up'], ['biceps', 'biceps-curl'],
    ],
  },
  full_c: {
    name: 'Full body C', needs: FULL_NEED, may: FULL_MAY,
    standard: [
      [FRONT, 'goblet-squat', 'leg-press'], ['chest', 'machine-chest-press', 'knee-push-up'],
      ['back', 'machine-row', 'one-arm-dumbbell-row'], [HIND, 'glute-bridge', 'seated-leg-curl'], ['triceps', 'triceps-pushdown'],
    ],
  },
  upper_a: {
    name: 'Upper body A', needs: UPPER_NEED, may: UPPER_MAY,
    standard: [
      ['chest', 'dumbbell-bench-press', 'dumbbell-floor-press'], ['back', 'seated-cable-row', 'one-arm-dumbbell-row'],
      ['shoulders', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press'], ['back', 'lat-pulldown'], ['biceps', 'biceps-curl'], ['rear shoulders', 'rear-delt-fly'],
    ],
  },
  upper_b: {
    name: 'Upper body B', needs: UPPER_NEED, may: UPPER_MAY,
    standard: [
      ['back', 'lat-pulldown', 'one-arm-dumbbell-row'], ['chest', 'machine-chest-press', 'knee-push-up'],
      ['shoulders', 'seated-dumbbell-shoulder-press', 'lateral-raise'], ['rear shoulders', 'face-pull', 'rear-delt-fly'], ['triceps', 'triceps-pushdown'],
    ],
  },
  lower_a: {
    name: 'Lower body A', needs: LEGS_NEED, may: [SMALL_LEGS, 'core'],
    standard: [
      [FRONT, 'leg-press', 'goblet-squat'], [HIND, 'dumbbell-romanian-deadlift'], [FRONT, 'leg-extension', 'step-up'],
      [SMALL_LEGS, 'standing-calf-raise', 'calf-raise'], ['core', 'plank'],
    ],
  },
  lower_b: {
    name: 'Lower body B', needs: LEGS_NEED, may: [SMALL_LEGS, 'core'],
    standard: [
      [FRONT, 'goblet-squat', 'leg-press'], [HIND, 'seated-leg-curl', 'glute-bridge'], [HIND, 'glute-bridge', 'dumbbell-romanian-deadlift'],
      [SMALL_LEGS, 'hip-abduction-machine', 'side-lying-hip-abduction'], ['core', 'dead-bug'],
    ],
  },
  push: {
    name: 'Push', needs: [['chest'], ['shoulders'], ['triceps']], may: ['core'],
    standard: [
      ['chest', 'dumbbell-bench-press', 'dumbbell-floor-press'], ['shoulders', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press'],
      ['triceps', 'triceps-pushdown'], ['chest', 'machine-chest-press', 'knee-push-up'], ['shoulders', 'lateral-raise'],
    ],
  },
  pull: {
    name: 'Pull', needs: [['back'], ['biceps']], may: ['rear shoulders', 'core'],
    standard: [
      ['back', 'lat-pulldown', 'one-arm-dumbbell-row'], ['biceps', 'biceps-curl'], ['back', 'seated-cable-row'],
      ['rear shoulders', 'face-pull', 'rear-delt-fly'], ['biceps', 'hammer-curl'], ['core', 'dead-bug'],
    ],
  },
  legs: {
    name: 'Legs', needs: LEGS_NEED, may: [SMALL_LEGS, 'core'],
    standard: [
      [FRONT, 'leg-press', 'goblet-squat'], [HIND, 'dumbbell-romanian-deadlift'], [FRONT, 'leg-extension', 'step-up'],
      [HIND, 'seated-leg-curl', 'glute-bridge'], [SMALL_LEGS, 'standing-calf-raise', 'calf-raise'],
    ],
  },
  chest_triceps: {
    name: 'Chest and triceps', needs: [['chest'], ['triceps']], may: ['core'],
    standard: [
      ['chest', 'dumbbell-bench-press', 'dumbbell-floor-press'], ['triceps', 'triceps-pushdown'], ['chest', 'machine-chest-press', 'knee-push-up'],
      ['triceps', 'overhead-triceps-extension'], ['core', 'plank'], ['core', 'dead-bug'],
    ],
  },
  back_biceps: {
    name: 'Back and biceps', needs: [['back'], ['biceps']], may: ['rear shoulders', 'core'],
    standard: [
      ['back', 'lat-pulldown', 'one-arm-dumbbell-row'], ['biceps', 'biceps-curl'], ['back', 'seated-cable-row'],
      ['rear shoulders', 'face-pull', 'rear-delt-fly'], ['biceps', 'hammer-curl'], ['core', 'dead-bug'],
    ],
  },
  legs_shoulders: {
    name: 'Legs and shoulders', needs: [...LEGS_NEED, ['shoulders']], may: ['rear shoulders', SMALL_LEGS, 'core'],
    standard: [
      [FRONT, 'leg-press', 'goblet-squat'], [HIND, 'dumbbell-romanian-deadlift'], ['shoulders', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press'],
      [HIND, 'seated-leg-curl', 'glute-bridge'], ['shoulders', 'lateral-raise'],
    ],
  },
  shoulders_arms: {
    name: 'Shoulders and arms', needs: [['shoulders'], ['biceps'], ['triceps']], may: ['rear shoulders', 'core'],
    standard: [
      ['shoulders', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press'], ['biceps', 'hammer-curl'], ['triceps', 'overhead-triceps-extension'],
      ['rear shoulders', 'rear-delt-fly'], ['shoulders', 'lateral-raise'],
    ],
  },
} satisfies Record<string, Focus>
export type FocusKey = keyof typeof FOCUS
export const FOCUS_KEYS = Object.keys(FOCUS) as FocusKey[]

/**
 * The sessions in a week, in order. The same every week, so progress is easy to see.
 * With 4 days, the last two are back to back, so they never share a main muscle.
 */
export const SPLIT_WEEKS: Record<Days, Partial<Record<SplitType, FocusKey[]>>> = {
  2: { full_split: ['full_a', 'full_b'], upper_lower: ['upper_a', 'lower_a'] },
  3: {
    full_split: ['full_a', 'full_b', 'full_c'],
    upper_lower: ['upper_a', 'lower_a', 'full_c'],
    push_pull_legs: ['push', 'pull', 'legs'],
    muscle_pairs: ['chest_triceps', 'back_biceps', 'legs_shoulders'],
  },
  4: {
    upper_lower: ['upper_a', 'lower_a', 'upper_b', 'lower_b'],
    push_pull_legs: ['full_c', 'push', 'legs', 'pull'],
    muscle_pairs: ['back_biceps', 'shoulders_arms', 'chest_triceps', 'legs'],
  },
}
export const splitsFor = (days: Days) => SPLIT_TYPES.filter(t => SPLIT_WEEKS[days][t])

export function recommendSplit(goal: Goal, days: Days): SplitType {
  if (days === 2) return 'full_split'
  if (days === 4) return 'upper_lower'
  return goal === 'muscle' ? 'push_pull_legs' : 'full_split'
}

export function splitReason(type: SplitType, days: Days): string {
  if (type === 'full_split') return 'You train your legs, upper body and back at every visit, so one missed day matters less.'
  if (type === 'upper_lower') {
    if (days === 2) return 'One visit for your upper body and one for your legs, so each has a clear focus.'
    return days === 3
      ? 'An upper-body day, a leg day and a full-body day, so you train everything twice a week.'
      : 'Two upper-body days and two leg days, so you train everything twice a week with rest in between.'
  }
  if (type === 'push_pull_legs') {
    return `Chest, shoulders and triceps together, back and biceps together, and legs on their own day.${days === 4 ? ' A full-body day adds a second round for the main muscles.' : ' Each muscle gets a focused session.'}`
  }
  return 'Each visit pairs muscles that work well together, so you can give them your full attention.'
}

// ─── Building ────────────────────────────────────────────────

export const SPLIT_RULES = {
  exercises: { min: 4, max: 6 },
  /** What a plan is written with. The steps up come from stepUp. */
  sets: { min: 2, max: 3 },
  minutes: { min: 25, max: 60 },
  cardioVisits: 2,
  /** From week 2. */
  leastWeekly: { legs: 6, push: 6, pull: 6 },
  mostWeekly: {
    chest: 14, shoulders: 14, 'rear shoulders': 9, back: 16, biceps: 10, triceps: 10,
    'front thighs': 16, 'glutes and back of thighs': 16, 'calves and hips': 9, core: 12, cardio: 4,
  } satisfies Record<Muscle, number>,
} as const

const isMinutes = (x: PlannedExercise) => getExercise(x.exerciseId)?.measure === 'minutes'
const orderOf = (e: Exercise) => (e.pattern === 'cardio' ? 3 : sizeOrder(e))

/** Week 1 eases them back in, week 2 is the full plan, weeks 3 and 4 add a set to the first two big exercises. */
export function stepUp(items: PlannedExercise[], week: number): PlannedExercise[] {
  const big = items.filter(x => orderOf(getExercise(x.exerciseId)!) === 0).slice(0, 2)
  return items.map(x => {
    if (isMinutes(x)) return x
    if (week === 0) return { ...x, sets: Math.min(x.sets, LIMITS.sets.gentleMax) }
    return week >= 2 && big.includes(x) ? { ...x, sets: Math.min(x.sets + 1, LIMITS.sets.experiencedMax) } : x
  })
}

export const repeatSplit = (week: { focus: FocusKey; items: PlannedExercise[] }[]): Plan => ({
  weeks: Array.from({ length: LIMITS.weeks }, (_, w) => ({
    sessions: week.map(({ focus, items }) => ({ name: FOCUS[focus].name, exercises: stepUp(items, w) })),
  })),
})

export type SplitPerson = {
  supported: boolean
  /** Ends sessions with cardio. Never set for someone underweight. */
  fatLoss: boolean
}

function standardSession(focus: Focus, list: Exercise[], { supported, fatLoss }: SplitPerson): Exercise[] {
  const cost = (e: Exercise, prefer: string[]) => {
    const i = prefer.indexOf(e.id)
    const hard = supported && (OWN_WEIGHT.has(e.id) || e.id === 'dumbbell-romanian-deadlift')
    return (i < 0 ? prefer.length : i) + (hard ? 100 : 0)
  }
  const chosen: Exercise[] = []
  for (const [muscle, ...prefer] of focus.standard) {
    // Cardio takes the place of the last exercises, so the visit stays under an hour.
    if (chosen.length >= (fatLoss ? 4 : 5)) break
    const [best] = list.filter(e => muscleOf(e) === muscle && !chosen.includes(e)).sort((a, b) => cost(a, prefer) - cost(b, prefer))
    if (best) chosen.push(best)
  }
  const cardio = ['stationary-bike', 'elliptical', 'brisk-walk'].flatMap(id => list.find(e => e.id === id) ?? [])[0]
  if (fatLoss && cardio) chosen.push(cardio)
  return chosen.sort((a, b) => orderOf(a) - orderOf(b))
}

export function buildSplitPlan(type: SplitType, ctx: PlanContext, person: SplitPerson): Plan | null {
  const week = SPLIT_WEEKS[ctx.daysPerWeek as Days]?.[type]
  if (!week) return null
  const list = splitExercises(ctx)
  const plan = repeatSplit(week.map(focus => ({
    focus,
    items: standardSession(FOCUS[focus], list, person).map(e => prescribe(e, type, false, 1, person.supported)),
  })))
  const checked = checkPlan(plan, ctx, EXERCISES)
  return checked.ok && checkSplit(checked.plan, ctx, type, person).length === 0 ? checked.plan : null
}

/** The recommended split first. Null means none could be built, so use the beginner plans. */
export function buildSplitOptions(goal: Goal, ctx: PlanContext, person: SplitPerson): { reason: string; options: PlanOption[] } | null {
  const days = ctx.daysPerWeek as Days
  const first = recommendSplit(goal, days)
  const types = [first, ...splitsFor(days).filter(t => t !== first)]
  const options = types.flatMap((type): PlanOption[] => {
    const plan = buildSplitPlan(type, ctx, person)
    return plan ? [{ type, source: 'template', plan }] : []
  })
  return options[0]?.type === first ? { reason: splitReason(first, days), options } : null
}

// ─── Checking ────────────────────────────────────────────────

const REGION: Partial<Record<Muscle, 'legs' | 'push' | 'pull'>> = {
  chest: 'push', shoulders: 'push', back: 'pull', 'rear shoulders': 'pull', [FRONT]: 'legs', [HIND]: 'legs',
}

/** Is it a good split? checkPlan covers whether it is a safe one. A plan must pass both. */
export function checkSplit(plan: Plan, ctx: PlanContext, type: SplitType, { supported, fatLoss }: SplitPerson): Problem[] {
  const problems: Problem[] = []
  const expected = SPLIT_WEEKS[ctx.daysPerWeek as Days]?.[type]
  if (!expected) return [{ path: 'weeks', message: 'That split does not fit this number of days' }]
  const list = splitExercises(ctx)
  const { exercises, minutes, leastWeekly, mostWeekly, cardioVisits } = SPLIT_RULES

  plan.weeks.forEach((week, w) => {
    const sets = new Map<Muscle, number>()
    let withCardio = 0
    week.sessions.forEach((session, s) => {
      const path = `weeks[${w}].sessions[${s}]`
      const fail = (message: string) => problems.push({ path, message })
      const focus: Focus | undefined = FOCUS[expected[s]]
      if (!focus || session.name !== focus.name) return fail(`Should be ${focus?.name ?? 'left out'}`)
      const chosen = session.exercises.flatMap(x => getExercise(x.exerciseId) ?? [])
      const muscles = chosen.map(muscleOf)
      session.exercises.forEach((x, i) => sets.set(muscles[i], (sets.get(muscles[i]) ?? 0) + x.sets))
      const cardio = muscles.filter(m => m === 'cardio').length
      if (cardio) withCardio++

      if (chosen.length < exercises.min || chosen.length > exercises.max) fail(`Needs ${exercises.min} to ${exercises.max} exercises`)
      for (const group of focus.needs) {
        const possible = list.some(e => group.includes(muscleOf(e)))
        if (possible && !muscles.some(m => group.includes(m))) fail(`Needs an exercise for ${group.join(' or ')}`)
      }
      const fits = [...focus.needs.flat(), ...focus.may]
      chosen.forEach((e, i) => {
        if (muscles[i] !== 'cardio' && !fits.includes(muscles[i])) fail(`${e.name} trains ${muscles[i]}, which is not part of this session`)
        if (TOO_EASY.has(e.id)) fail(`${e.name} is too easy for this person`)
      })
      if (cardio > 1 || (cardio && !fatLoss)) fail(fatLoss ? 'Use one cardio exercise at most' : 'This person has not asked for cardio')
      if (chosen.some((e, i) => i > 0 && orderOf(e) < orderOf(chosen[i - 1]))) {
        fail('Order must be bigger exercises, then smaller ones, then core, then cardio')
      }
      const length = sessionMinutes(session)
      if (length < minutes.min || length > minutes.max) fail(`Takes about ${length} minutes. It must take ${minutes.min} to ${minutes.max}`)
      if (supported) {
        for (const e of chosen.filter(x => OWN_WEIGHT.has(x.id))) {
          const better = list.find(x => muscleOf(x) === muscleOf(e) && !OWN_WEIGHT.has(x.id) && !chosen.includes(x))
          if (better) fail(`${e.name} holds up a lot of body weight. Use something more supportive, such as ${better.name}`)
        }
      }
    })

    const path = `weeks[${w}]`
    for (const [muscle, most] of Object.entries(mostWeekly) as [Muscle, number][]) {
      if ((sets.get(muscle) ?? 0) > most) problems.push({ path, message: `${sets.get(muscle)} sets a week for ${muscle}. The most is ${most}` })
    }
    if (w > 0) {
      for (const [region, least] of Object.entries(leastWeekly)) {
        const total = [...sets].reduce((sum, [m, n]) => sum + (REGION[m] === region ? n : 0), 0)
        if (total < least) problems.push({ path, message: `${total} sets a week for ${region}. It needs at least ${least}` })
      }
    }
    if (fatLoss && withCardio < cardioVisits) problems.push({ path, message: `Needs cardio at the end of at least ${cardioVisits} sessions` })
  })
  return problems
}
