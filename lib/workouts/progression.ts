import type { Exercise } from '../exercises/types.ts'
import type { PlanType } from '../plans/engine.ts'
import type { Plan, PlannedExercise } from '../safety/plan-rules.ts'
import { askedFor, type LoggedSet, type Workout } from './session.ts'

// When to add weight, and why. Rules, not AI. A suggestion is never saved into the plan:
// it is worked out from what the person logged, and they can always choose another weight.

export const FEELS = ['easy', 'right', 'hard'] as const
export type Feel = (typeof FEELS)[number]

/** One finished session of one exercise. */
export type Past = { at: string; sets: LoggedSet[]; setsPlanned: number }

export type NextStep = {
  kind: 'start' | 'up' | 'hold'
  /** 0 when the exercise has no weight to choose. */
  kg: number
  /** Reps, seconds or minutes to begin with. */
  amount: number
  why: string | null
}

/** After a longer break than this, start with a weight they know. Our own cautious choice. */
const BREAK_DAYS = 21
const DAY = 86_400_000

/** Kept on every set, but the last set decides: undoing and logging it again asks again. */
export const feelOf = (sets: LoggedSet[]): Feel | null => sets.at(-1)?.feel ?? null

/** The lightest set, so one heavier try never counts as the working weight. */
export const workingKg = (p: Past) => Math.min(...p.sets.map(s => s.weight_kg))
export const lowestAmount = (p: Past) => Math.min(...p.sets.map(s => s.reps))

const reached = (p: Past, amount: number) => p.sets.length >= p.setsPlanned && lowestAmount(p) >= amount

/**
 * From 10 kg to 15 kg is a 50% jump, and light weights make jumps like that common. Past
 * this share, people build a few more reps first. Our own numbers, for a trainer to check.
 */
const BIG_JUMP = 0.2
const EXTRA_REPS = 3
export const isBigJump = (e: Exercise, kg: number) => e.load.kind === 'weight' && e.load.stepKg > kg * BIG_JUMP

type Options = {
  /** False for gentle plans, and whenever we could not read the person's limits. */
  mayGoUp: boolean
  now: string
  /** They have trained before, so they may know their weight better than we do. */
  experienced?: boolean
  /** A harder exercise this person may swap to, if there is one. */
  harder?: string
}

/** `past` is newest first, and holds only finished sessions of this exercise. */
export function nextStep(e: Exercise, item: PlannedExercise, past: Past[], { mayGoUp, now, harder, experienced }: Options): NextStep {
  const { min, max } = item.target
  const [last, before] = past
  if (!last) return { kind: 'start', kg: item.startKg, amount: min, why: experienced && e.load.kind === 'weight' ? `Know your usual weight for ${min} to ${max} ${e.measure}? Use that instead.` : null }

  const weighted = e.load.kind === 'weight'
  const kg = weighted ? workingKg(last) : 0
  const unit = e.measure
  const big = mayGoUp && isBigJump(e, kg)
  /** What earns the next step. */
  const goal = big ? max + EXTRA_REPS : max
  const hold = (why: string): NextStep => ({ kind: 'hold', kg, amount: Math.min(goal, Math.max(min, lowestAmount(last))), why })

  const feel = feelOf(last.sets)
  const top = reached(last, max)
  const ready = reached(last, goal)
  const twice = ready && before !== undefined && reached(before, goal) && workingKg(before) >= workingKg(last)

  if (feel === 'hard') {
    return hold(weighted
      ? 'It felt hard, so keep this weight until it feels right. Go lighter if you need to.'
      : 'It felt hard, so stay here until it feels right. Do less if you need to.')
  }
  if (!top) {
    return hold(weighted
      ? `Keep this weight. When you reach ${max} ${unit} on every set, you’re close to a heavier one.`
      : `Build up to ${max} ${unit}${last.setsPlanned > 1 ? ' on every set' : ''}.`)
  }
  if (!mayGoUp) {
    return hold(`You reached ${max} ${unit}. We keep things steady on your plan, so ask your doctor or physio before you do more.`)
  }
  if (!ready) {
    return hold(`You reached ${max} ${unit}. The next weight is a big jump, so build up to ${goal} ${unit} on every set first.`)
  }
  if (feel !== 'easy' && !twice) {
    return hold(`You reached ${goal} ${unit}${last.setsPlanned > 1 ? ' on every set' : ''}. Do that once more and you’re ready for the next step.`)
  }
  if (Date.parse(now) - Date.parse(last.at) > BREAK_DAYS * DAY) {
    return hold(`It’s been more than ${BREAK_DAYS / 7} weeks, so start with what you know.`)
  }

  const because = `You reached ${goal} ${unit}${last.setsPlanned > 1 ? ' on every set' : ''}${weighted ? ` at ${kg} kg` : ''}${feel === 'easy' ? ', and it felt easy' : ', twice in a row'}.`
  if (e.load.kind === 'weight') {
    const heavier = kg + e.load.stepKg
    return { kind: 'up', kg: heavier, amount: min, why: `${because} Try ${heavier} kg, and expect fewer ${unit} at first.` }
  }
  if (e.load.kind === 'assistance') return { kind: 'up', kg: 0, amount: min, why: `${because} Try one step less help on the machine.` }
  if (harder) return { kind: 'up', kg: 0, amount: max, why: `${because} You’re ready for a harder version: swap to ${harder} when you want to.` }
  return hold(`${because} That’s the top for this one, so keep it there.`)
}

/** From the third time, people know the movement, so its instructions start folded away. */
export const FOLD_AFTER = 2
export const knowsIt = (past: Past[]) => past.length >= FOLD_AFTER

export type SavedSet = LoggedSet & { session_id: string }

/** Finished sessions by exercise, newest first. */
export function pastByExercise(workouts: Workout[], sets: SavedSet[], plan: Plan, type: PlanType, gentle: boolean, find: (id: string) => Exercise | undefined): Record<string, Past[]> {
  const past: Record<string, Past[]> = {}
  const finished = workouts
    .filter((w): w is Workout & { completed_at: string } => w.completed_at !== null)
    .sort((a, b) => Date.parse(b.completed_at) - Date.parse(a.completed_at))
  for (const w of finished) {
    const mine = sets.filter(s => s.session_id === w.id).sort((a, b) => a.set_number - b.set_number)
    for (const id of new Set(mine.map(s => s.exercise_id))) {
      const e = find(id)
      if (!e) continue
      ;(past[id] ??= []).push({
        at: w.completed_at,
        sets: mine.filter(s => s.exercise_id === id),
        setsPlanned: askedFor(plan, w, e, type, gentle).sets,
      })
    }
  }
  return past
}

/** Adds older sessions after newer ones, by exercise. */
export function joinPast(newer: Record<string, Past[]>, older: Record<string, Past[]>): Record<string, Past[]> {
  const joined = { ...newer }
  for (const [id, sessions] of Object.entries(older)) joined[id] = [...(joined[id] ?? []), ...sessions]
  return joined
}
