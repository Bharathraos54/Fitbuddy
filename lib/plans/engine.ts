import { EXERCISES, getExercise } from '../exercises/library.ts'
import type { Exercise, Pattern } from '../exercises/types.ts'
import {
  allowedExercises,
  checkPlan,
  LIMITS,
  type Plan,
  type PlanContext,
  type PlannedExercise,
  type PlannedSession,
} from '../safety/plan-rules.ts'
import type { Days, Goal } from './answers.ts'
import type { BodyEffects } from './body.ts'

// Builds the standard plans from rules. The AI can write the sessions of the recommended
// plan instead (see ai.ts). Weights and the schedule always come from here.

export const PLAN_TYPES = ['full', 'cardio', 'short'] as const
/** Plans for beginners. */
export type StandardType = (typeof PLAN_TYPES)[number]
/** Plans for people who have trained before. See splits.ts. */
export const SPLIT_TYPES = ['full_split', 'upper_lower', 'push_pull_legs', 'muscle_pairs'] as const
export type SplitType = (typeof SPLIT_TYPES)[number]
export type PlanType = StandardType | SplitType
export const isSplit = (type: PlanType): type is SplitType => (SPLIT_TYPES as readonly PlanType[]).includes(type)

export const PLAN_TEXT: Record<PlanType, { title: string; summary: string; goodIf: string; tradeOff: string }> = {
  full: {
    title: 'Full body',
    summary: 'Every strength session works your legs, upper body and core.',
    goodIf: 'you want the most strength practice.',
    tradeOff: 'less cardio.',
  },
  cardio: {
    title: 'Strength + cardio',
    summary: 'A mix of full-body strength sessions and steady cardio.',
    goodIf: 'you want to lose fat or improve your stamina.',
    tradeOff: 'fewer strength sessions, so lifts may go up more slowly.',
  },
  short: {
    title: 'Short sessions',
    summary: 'Fewer exercises each visit, covering your whole body over the week.',
    goodIf: 'you are pressed for time or want a gentler start.',
    tradeOff: 'fewer exercises each visit.',
  },
  full_split: {
    title: 'Full body, every visit',
    summary: 'Each session trains your legs, upper body and back, with different exercises each day.',
    goodIf: 'you sometimes miss a day.',
    tradeOff: 'less time on any one muscle.',
  },
  upper_lower: {
    title: 'Upper / lower',
    summary: 'Upper-body days and leg days, taking turns.',
    goodIf: 'you want a balanced week that is easy to remember.',
    tradeOff: 'whole days on legs, which can feel tough at first.',
  },
  push_pull_legs: {
    title: 'Push / pull / legs',
    summary: 'Push is chest, shoulders and triceps. Pull is back and biceps. Legs get their own day.',
    goodIf: 'you like each visit to have a clear focus.',
    tradeOff: 'miss a day and those muscles wait longer.',
  },
  muscle_pairs: {
    title: 'Muscle pairs',
    summary: 'Two or three muscles each visit, such as chest and triceps, or back and biceps.',
    goodIf: 'you enjoy working a couple of muscles hard.',
    tradeOff: 'most muscles get one main session a week.',
  },
}

export const TRAINING_DAYS: Record<Days, string[]> = {
  2: ['Mon', 'Thu'],
  3: ['Mon', 'Wed', 'Fri'],
  4: ['Mon', 'Wed', 'Fri', 'Sat'],
}

// ─── Slots ───────────────────────────────────────────────────

type Slot = {
  key: string
  patterns: Pattern[]
  /** Best first. */
  prefer: string[]
}

const PULL: Slot = {
  key: 'pull',
  patterns: ['pull'],
  prefer: ['seated-cable-row', 'machine-row', 'one-arm-dumbbell-row', 'lat-pulldown', 'rear-delt-fly'],
}
const SQUAT: Slot = { key: 'legs', patterns: ['squat'], prefer: ['leg-press', 'goblet-squat', 'bodyweight-squat'] }
const PUSH: Slot = {
  key: 'push',
  patterns: ['push'],
  prefer: ['machine-chest-press', 'dumbbell-floor-press', 'incline-push-up', 'wall-push-up'],
}
const LEGS_B: Slot = {
  key: 'legs',
  patterns: ['lunge', 'leg_isolation'],
  prefer: ['step-up', 'reverse-lunge', 'leg-extension', 'hip-abduction-machine', 'side-lying-hip-abduction'],
}
const OVERHEAD: Slot = {
  key: 'shoulders',
  patterns: ['overhead_push'],
  prefer: ['machine-shoulder-press', 'seated-dumbbell-shoulder-press', 'lateral-raise'],
}
const PULL_B: Slot = {
  key: 'pull',
  patterns: ['pull'],
  prefer: ['lat-pulldown', 'one-arm-dumbbell-row', 'machine-row', 'seated-cable-row', 'rear-delt-fly'],
}
const HINGE: Slot = {
  key: 'hips',
  patterns: ['hinge'],
  prefer: ['dumbbell-romanian-deadlift', 'glute-bridge', 'bodyweight-good-morning'],
}

/** For heavier people, a seated machine trains the back of the thighs without bending over with weights. */
const SUPPORTED_HIPS_A: Slot = {
  key: 'hips',
  patterns: ['hinge', 'leg_isolation'],
  prefer: ['seated-leg-curl', ...HINGE.prefer],
}
const HIPS_B: Slot = {
  key: 'hips',
  patterns: ['hinge', 'leg_isolation'],
  prefer: ['seated-leg-curl', 'glute-bridge', 'dumbbell-romanian-deadlift', 'calf-raise'],
}
/** Not the leg curl again: Strength A has it. */
const SUPPORTED_HIPS_B: Slot = { ...HIPS_B, prefer: ['glute-bridge', 'seated-leg-curl', 'dumbbell-romanian-deadlift', 'calf-raise'] }
const SUPPORTED_SLOTS = new Map([[HINGE, SUPPORTED_HIPS_A], [HIPS_B, SUPPORTED_HIPS_B]])

const STRENGTH_SLOTS = {
  fullA: [
    SQUAT,
    PUSH,
    PULL,
    HINGE,
    { key: 'core', patterns: ['core'], prefer: ['dead-bug', 'incline-plank', 'bird-dog', 'pallof-press'] },
  ],
  fullB: [
    LEGS_B,
    OVERHEAD,
    PULL_B,
    HIPS_B,
    { key: 'core', patterns: ['core'], prefer: ['plank', 'bird-dog', 'incline-plank', 'dead-bug', 'pallof-press'] },
  ],
  shortA: [SQUAT, PUSH, PULL],
  shortB: [HINGE, OVERHEAD, PULL_B],
} satisfies Record<string, Slot[]>
type StrengthKey = keyof typeof STRENGTH_SLOTS

const CARDIO_SLOTS: Slot[] = [
  { key: 'cardio', patterns: ['cardio'], prefer: ['treadmill-walk', 'brisk-walk', 'stationary-bike', 'elliptical'] },
  { key: 'cardio2', patterns: ['cardio'], prefer: ['stationary-bike', 'elliptical', 'treadmill-walk'] },
  { key: 'core', patterns: ['core'], prefer: ['bird-dog', 'dead-bug', 'incline-plank', 'pallof-press'] },
]

function candidates(slot: Slot, allowed: Exercise[]): Exercise[] {
  return allowed.filter(e => slot.patterns.includes(e.pattern))
}

/** You hold up most of your own weight in these, so they come last for heavier people. */
export const OWN_WEIGHT = new Set([
  'step-up', 'reverse-lunge', 'incline-push-up', 'knee-push-up', 'push-up',
  'incline-plank', 'plank', 'side-plank', 'assisted-pull-up', 'treadmill-walk',
])

const rank = (slot: Slot, e: Exercise, supported: boolean) => {
  const i = slot.prefer.indexOf(e.id)
  return (i < 0 ? slot.prefer.length : i) + (supported && OWN_WEIGHT.has(e.id) ? 100 : 0)
}

const LOWER: Pattern[] = ['squat', 'lunge', 'hinge', 'leg_isolation']
const UPPER: Pattern[] = ['push', 'overhead_push', 'pull', 'arms']

const SMALL = new Set([
  'calf-raise', 'standing-calf-raise', 'hip-abduction-machine', 'side-lying-hip-abduction',
  'lateral-raise', 'face-pull', 'rear-delt-fly',
])
/** Bigger exercises go first, while people are fresh, then smaller ones, then core. */
export const sizeOrder = (e: Exercise): 0 | 1 | 2 =>
  e.pattern === 'core' ? 2 : e.pattern === 'arms' || SMALL.has(e.id) ? 1 : 0

function templateFill(slots: Slot[], suitable: Exercise[], count: number, supported: boolean): Exercise[] {
  const allowed = supported
    ? [...suitable.filter(e => !OWN_WEIGHT.has(e.id)), ...suitable.filter(e => OWN_WEIGHT.has(e.id))]
    : suitable
  const chosen: Exercise[] = []
  const unused = (patterns: Pattern[]) =>
    allowed.find(e => patterns.includes(e.pattern) && !chosen.some(c => c.pattern === e.pattern))

  for (const slot of slots) {
    const [best] = candidates(slot, allowed)
      .filter(e => !chosen.includes(e))
      .sort((a, b) => rank(slot, a, supported) - rank(slot, b, supported))
    // Some places and restrictions leave a slot empty. Stay with the same half of the body.
    const region = [LOWER, UPPER].find(r => r.includes(slot.patterns[0]))
    const pick = best ?? (region && unused(region))
    if (pick) chosen.push(pick)
  }
  while (chosen.length < count) {
    const next =
      unused([...LOWER, ...UPPER, 'core']) ??
      allowed.find(e => e.pattern !== 'cardio' && !chosen.includes(e))
    if (!next) break
    chosen.push(next)
  }
  return chosen.slice(0, count).sort((a, b) => sizeOrder(a) - sizeOrder(b))
}

// ─── Plans ───────────────────────────────────────────────────

/** S = strength (alternates A, B), C = cardio. */
export function schedule(type: StandardType, days: number): ('S' | 'C')[] {
  const strengthFirst: Record<number, string> = { 2: 'SS', 3: 'SSS', 4: 'SSSC' }
  const mixed: Record<number, string> = { 2: 'SC', 3: 'SCS', 4: 'SCSC' }
  return [...((type === 'cardio' ? mixed : strengthFirst)[days] ?? '')] as ('S' | 'C')[]
}

export function prescribe(e: Exercise, type: PlanType, gentle: boolean, week: number, supported = false): PlannedExercise {
  if (e.measure === 'minutes') {
    const target = type === 'short' ? { min: 5, max: 10 } : { min: 10, max: 15 }
    return { exerciseId: e.id, sets: 1, target, startKg: 0 }
  }
  return {
    exerciseId: e.id,
    // One set fewer in week 1, while everything is new. Heavier people keep the lighter core work.
    sets: gentle || week === 0 || (supported && e.pattern === 'core') ? LIGHT_WEEK_SETS : LIMITS.sets.max,
    target: { ...e.target },
    startKg: e.load.kind === 'weight' ? e.load.startKg : 0,
  }
}

const SESSION_NAMES = { A: 'Strength A', B: 'Strength B', C: 'Cardio and core' } as const
export type SessionKey = keyof typeof SESSION_NAMES
export const LIGHT_WEEK_SETS = LIMITS.sets.gentleMax

/** Repeats the sessions over the 4 weeks. A and B take turns. */
export function repeatSessions(type: StandardType, days: number, exercises: (key: SessionKey, week: number) => PlannedExercise[]): Plan {
  let strengthCount = 0
  return {
    weeks: Array.from({ length: LIMITS.weeks }, (_, week) => ({
      sessions: schedule(type, days).map((kind): PlannedSession => {
        const key = kind === 'C' ? 'C' : strengthCount++ % 2 === 0 ? 'A' : 'B'
        return { name: SESSION_NAMES[key], exercises: exercises(key, week) }
      }),
    })),
  }
}

/** Null when there are too few suitable exercises, or a check fails. Callers must not force it. */
export function buildPlan(type: StandardType, ctx: PlanContext, supported = false): Plan | null {
  const { gentle } = ctx.restrictions
  const allowed = allowedExercises(ctx)
  const strength = (letter: 'A' | 'B') => {
    const usual: Slot[] = STRENGTH_SLOTS[`${type === 'short' ? 'short' : 'full'}${letter}` as StrengthKey]
    const slots = supported ? usual.map(slot => SUPPORTED_SLOTS.get(slot) ?? slot) : usual
    return templateFill(slots, allowed, gentle ? Math.min(slots.length, LIMITS.exercises.gentleMax) : slots.length, supported)
  }
  const chosen = { A: strength('A'), B: strength('B'), C: templateFill(CARDIO_SLOTS, allowed, 3, supported) }

  const plan = repeatSessions(type, ctx.daysPerWeek, (key, week) => chosen[key].map(e => prescribe(e, type, gentle, week, supported)))
  const checked = checkPlan(plan, ctx, EXERCISES)
  return checked.ok ? checked.plan : null
}

export function recommend(goal: Goal, days: Days, gentle: boolean, underweight = false): { type: StandardType; reason: string } {
  if (gentle) {
    return {
      type: 'short',
      reason: 'You told us about something we should be careful with, so this is our gentlest plan: short sessions, light weights and first-timer exercises.',
    }
  }
  if (underweight && goal === 'fat') {
    return { type: 'full', reason: 'We suggest building strength first, rather than losing fat. The note under your plan explains why.' }
  }
  if (goal === 'fat' && days > 2) {
    return {
      type: 'cardio',
      reason: 'You want to lose fat. Strength work helps you keep your muscle, and cardio uses extra energy and builds stamina.',
    }
  }
  const why: Record<Goal, string> = {
    muscle: 'You want to build muscle. Working your whole body each visit means every muscle gets practice more than once a week.',
    fat: 'With 2 days a week, full-body strength sessions make the most of each visit and help you keep your muscle while you lose fat.',
    fit: 'You want to get fit and strong. Working your whole body each visit builds strength everywhere, with movements that repeat so you learn them.',
  }
  return { type: 'full', reason: why[goal] }
}

export type PlanSource = 'ai' | 'template'
export type PlanOption = { type: PlanType; source: PlanSource; plan: Plan }

/** The recommended plan first. A gentle plan has no alternatives. Null means no safe plan is possible. */
export function buildOptions(
  goal: Goal,
  ctx: PlanContext,
  body?: BodyEffects
): { reason: string; options: (PlanOption & { type: StandardType })[] } | null {
  const { gentle } = ctx.restrictions
  const { type, reason } = recommend(goal, ctx.daysPerWeek as Days, gentle, body?.underweight)
  const types = gentle ? [type] : [type, ...PLAN_TYPES.filter(t => t !== type && !(body?.underweight && t === 'cardio'))]
  const options = types.flatMap((t): (PlanOption & { type: StandardType })[] => {
    const plan = buildPlan(t, ctx, body?.supported)
    return plan ? [{ type: t, source: 'template', plan }] : []
  })
  return options[0]?.type === type ? { reason, options } : null
}

/** Rough visit length, warm-up included, to the nearest 5 minutes. */
export function sessionMinutes(session: PlannedSession): number {
  const work = session.exercises.reduce((total, item) => {
    const e = getExercise(item.exerciseId)
    if (e?.measure === 'minutes') return total + item.target.max + 1
    return total + 1 + item.sets * (e?.perSide ? 2.7 : 2.2)
  }, 5)
  return Math.round(work / 5) * 5
}
