import { getExercise } from '../exercises/library.ts'
import type { Exercise } from '../exercises/types.ts'
import { isObject } from '../plans/answers.ts'
import { prescribe, type PlanType } from '../plans/engine.ts'
import { startWeight } from '../plans/weights.ts'
import type { Feel } from './progression.ts'
import { isAllowed, safeSwaps, type Plan, type PlanContext, type PlannedExercise, type PlannedSession, type SafeSwap } from '../safety/plan-rules.ts'

// The rules behind the weekly view and the guided workout. No database or screen code here.

/** Both count from 1. */
export type Slot = { week: number; position: number }
/** Planned exercise id -> the one done instead, for one session. */
export type Swaps = Record<string, string>
export type Workout = Slot & { id: string; completed_at: string | null; swaps: Swaps }
export type LoggedSet = { exercise_id: string; set_number: number; reps: number; weight_kg: number; feel?: Feel | null }

export type SwapOption = { kind: SafeSwap['kind'] | 'planned'; id: string; name: string }
export type WorkoutItem = { plannedId: string; item: PlannedExercise; options: SwapOption[] }

export function parseSlot(week: unknown, position: unknown): Slot | null {
  const [w, p] = [Number(week), Number(position)]
  return Number.isInteger(w) && Number.isInteger(p) && w > 0 && p > 0 ? { week: w, position: p } : null
}

export function plannedSession(plan: Plan, slot: Slot): PlannedSession | undefined {
  return plan.weeks[slot.week - 1]?.sessions[slot.position - 1]
}

export function findWorkout(workouts: Workout[], slot: Slot): Workout | undefined {
  return workouts.find(w => w.week === slot.week && w.position === slot.position)
}

/**
 * The first planned session not finished yet. The plan waits for the person, so a missed
 * week never skips anything. Null when all four weeks are done.
 */
export function nextSlot(plan: Plan, workouts: Workout[]): Slot | null {
  for (const [w, week] of plan.weeks.entries()) {
    for (const p of week.sessions.keys()) {
      const slot = { week: w + 1, position: p + 1 }
      if (!findWorkout(workouts, slot)?.completed_at) return slot
    }
  }
  return null
}

/** A swap keeps the number of sets it replaces, unless one of the two is counted in minutes. */
export function swappedItem(planned: PlannedExercise, swapped: Exercise, type: PlanType, gentle: boolean, week: number): PlannedExercise {
  const usual = prescribe(swapped, type, gentle, week - 1)
  const minutes = [getExercise(planned.exerciseId)?.measure, swapped.measure].includes('minutes')
  return minutes ? usual : { ...usual, sets: planned.sets }
}

/** What the plan asked for in a workout, swaps included. */
export function askedFor(plan: Plan, w: Workout, e: Exercise, type: PlanType, gentle: boolean): PlannedExercise {
  const exercises = plannedSession(plan, w)?.exercises ?? []
  const swappedIn = exercises.find(x => w.swaps[x.exerciseId] === e.id)
  if (swappedIn) return swappedItem(swappedIn, e, type, gentle, w.week)
  return exercises.find(x => x.exerciseId === e.id) ?? prescribe(e, type, gentle, w.week - 1)
}

/**
 * The session with its swaps applied, and the swaps on offer for each exercise.
 * Without a context (we could not read the person's limits) nothing can be swapped.
 * Saved swaps are checked again here, because limits can change after a swap was made.
 */
export function workoutItems(
  session: PlannedSession,
  slot: Slot,
  type: PlanType,
  swaps: Swaps,
  ctx: PlanContext | null
): WorkoutItem[] {
  const used = new Set(session.exercises.map(e => e.exerciseId))
  const current = session.exercises.map(planned => {
    const swapped = getExercise(swaps[planned.exerciseId] ?? '')
    if (!ctx || !swapped || used.has(swapped.id) || !isAllowed(swapped, ctx)) return planned
    used.add(swapped.id)
    return { ...swappedItem(planned, swapped, type, ctx.restrictions.gentle, slot.week), startKg: startWeight(swapped, ctx.start ?? 'light') }
  })

  return session.exercises.map((planned, i) => {
    const item = current[i]
    const plannedId = planned.exerciseId
    const option = (kind: SwapOption['kind'], e: Exercise): SwapOption => ({ kind, id: e.id, name: e.name })
    const options = ctx
      ? safeSwaps(getExercise(item.exerciseId)!, ctx)
          .filter((s, n, all) => !used.has(s.exercise.id) && all.findIndex(o => o.exercise.id === s.exercise.id) === n)
          .map(s => option(s.kind, s.exercise))
      : []
    if (item.exerciseId !== plannedId) options.unshift(option('planned', getExercise(plannedId)!))
    return { plannedId, item, options }
  })
}

export type SetInput = { exerciseId: string; setNumber: number; amount: number; weightKg: number }

const MOST = { reps: 100, seconds: 600, minutes: 120 } as const
const MOST_KG = 300

/** Null unless the set belongs to this session and its numbers are believable. */
export function parseSet(input: unknown, items: WorkoutItem[]): SetInput | null {
  if (!isObject(input)) return null
  const { exerciseId, setNumber, amount, weightKg } = input
  const item = items.find(i => i.item.exerciseId === exerciseId)?.item
  const exercise = item && getExercise(item.exerciseId)
  if (!item || !exercise) return null
  if (!Number.isInteger(setNumber) || !Number.isInteger(amount) || typeof weightKg !== 'number') return null
  const [n, a] = [setNumber as number, amount as number]
  if (n < 1 || n > item.sets || a < 1 || a > MOST[exercise.measure]) return null
  if (!(weightKg >= 0 && weightKg <= MOST_KG) || (exercise.load.kind !== 'weight' && weightKg !== 0)) return null
  return { exerciseId: exercise.id, setNumber: n, amount: a, weightKg }
}
