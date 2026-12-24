import { EXERCISES } from '../exercises/library.ts'
import { isReason, REASONS, type ReasonKey } from '../exercises/reasons.ts'
import type { Exercise, Level, Place } from '../exercises/types.ts'
import type { StartGroup } from '../plans/weights.ts'
import type { Restrictions } from './screening.ts'

// Every plan must pass these rules before anyone sees it, whether it came from
// AI or from a template. If a plan fails, use the fallback; never patch it up.

export type PlanContext = {
  place: Place
  /** From the ability check. */
  level: Level
  daysPerWeek: number
  restrictions: Restrictions
  /** On a split, for people who have trained before. Allows one more set. */
  experienced?: boolean
  /** The weights they start with. Without it, the lightest. */
  start?: StartGroup
}

export type PlannedExercise = {
  exerciseId: string
  sets: number
  target: { min: number; max: number }
  /** 0 for bodyweight, cardio and assisted machines. Per dumbbell when using two. */
  startKg: number
  /** Why it was chosen. Only in plans the AI wrote. */
  reason?: ReasonKey
}
export type PlannedSession = { name: string; exercises: PlannedExercise[] }
export type Plan = { weeks: { sessions: PlannedSession[] }[] }

export type Problem = { path: string; message: string }
export type PlanCheck = { ok: true; plan: Plan } | { ok: false; problems: Problem[] }

export const LIMITS = {
  weeks: 4,
  days: { min: 2, max: 4 },
  exercises: { min: 3, max: 6, gentleMax: 4 },
  sets: { min: 1, max: 3, gentleMax: 2, experiencedMax: 4 },
  /** A gentle plan may use at most this share of an exercise's normal day-one limit. */
  gentleLoadShare: 0.6,
} as const

export function isAllowed(exercise: Exercise, ctx: PlanContext): boolean {
  const { gentle, avoidStress, avoidLyingFlat, avoidStaticHolds } = ctx.restrictions
  return (
    exercise.places.includes(ctx.place) &&
    exercise.level <= (gentle ? 1 : ctx.level) &&
    !exercise.stress.some(area => avoidStress.includes(area)) &&
    !(avoidLyingFlat && exercise.lyingFlat) &&
    !(avoidStaticHolds && exercise.staticHold)
  )
}

export function allowedExercises(ctx: PlanContext, library: Exercise[] = EXERCISES): Exercise[] {
  return library.filter(e => isAllowed(e, ctx))
}

export type SafeSwap = { kind: 'easier' | 'harder' | 'busy'; exercise: Exercise }

/** Swaps go through the same checks as the plan, so a swap can never undo the screening. */
export function safeSwaps(
  exercise: Exercise,
  ctx: PlanContext,
  library: Exercise[] = EXERCISES
): SafeSwap[] {
  return (['easier', 'harder', 'busy'] as const).flatMap(kind => {
    const target = library.find(e => e.id === exercise.swaps[kind])
    return target && isAllowed(target, ctx) ? [{ kind, exercise: target }] : []
  })
}

export function maxStartKg(exercise: Exercise, gentle: boolean): number {
  if (exercise.load.kind !== 'weight') return 0
  const { startKg, maxStartKg: normalMax } = exercise.load
  if (!gentle) return normalMax
  return Math.max(startKg, Math.floor(normalMax * LIMITS.gentleLoadShare))
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isWhole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

export function checkPlan(
  input: unknown,
  ctx: PlanContext,
  library: Exercise[] = EXERCISES
): PlanCheck {
  const problems: Problem[] = []
  const fail = (path: string, message: string) => problems.push({ path, message })
  const { gentle } = ctx.restrictions
  const byId = new Map(library.map(e => [e.id, e]))
  const firstWeight = new Map<string, number>()

  if (!isWhole(ctx.daysPerWeek) || ctx.daysPerWeek < LIMITS.days.min || ctx.daysPerWeek > LIMITS.days.max) {
    fail('daysPerWeek', `Must be ${LIMITS.days.min} to ${LIMITS.days.max} days`)
  }
  if (!isObject(input) || !Array.isArray(input.weeks)) {
    fail('weeks', 'Plan has no weeks')
    return { ok: false, problems }
  }
  if (input.weeks.length !== LIMITS.weeks) fail('weeks', `Must have ${LIMITS.weeks} weeks`)

  const weeks = input.weeks.map((week: unknown, w: number) => {
    const weekPath = `weeks[${w}]`
    const rawSessions = isObject(week) && Array.isArray(week.sessions) ? week.sessions : []
    if (rawSessions.length !== ctx.daysPerWeek) {
      fail(weekPath, `Must have ${ctx.daysPerWeek} sessions`)
    }

    const sessions = rawSessions.map((session: unknown, s: number): PlannedSession => {
      const path = `${weekPath}.sessions[${s}]`
      const raw = isObject(session) ? session : {}
      const name = typeof raw.name === 'string' ? raw.name.trim() : ''
      if (!name || name.length > 60) fail(path, 'Session needs a short name')

      const items = Array.isArray(raw.exercises) ? raw.exercises : []
      const most = gentle ? LIMITS.exercises.gentleMax : LIMITS.exercises.max
      if (items.length < LIMITS.exercises.min || items.length > most) {
        fail(path, `Must have ${LIMITS.exercises.min} to ${most} exercises`)
      }

      const seen = new Set<string>()
      const exercises = items.flatMap((item: unknown, i: number): PlannedExercise[] => {
        const at = `${path}.exercises[${i}]`
        const exercise =
          isObject(item) && typeof item.exerciseId === 'string' ? byId.get(item.exerciseId) : undefined
        if (!isObject(item) || !exercise) {
          fail(at, 'Exercise is not in the library')
          return []
        }
        if (seen.has(exercise.id)) fail(at, `${exercise.name} appears twice in one session`)
        seen.add(exercise.id)
        if (!isAllowed(exercise, ctx)) fail(at, `${exercise.name} is not suitable for this person`)

        const { sets, target, startKg, reason } = item
        if (reason !== undefined && !(isReason(reason) && REASONS[reason].fits(exercise))) {
          fail(at, `That reason is not true of ${exercise.name}`)
        }
        const mostSets =
          exercise.measure === 'minutes' ? 1 : gentle ? LIMITS.sets.gentleMax : ctx.experienced ? LIMITS.sets.experiencedMax : LIMITS.sets.max
        if (!isWhole(sets) || sets < LIMITS.sets.min || sets > mostSets) {
          fail(at, `Sets must be ${LIMITS.sets.min} to ${mostSets}`)
        }

        const range = isObject(target) ? target : {}
        const { min, max } = range
        if (
          !isWhole(min) ||
          !isWhole(max) ||
          min > max ||
          min < exercise.target.min ||
          max > exercise.target.max
        ) {
          fail(at, `Target must be within ${exercise.target.min} to ${exercise.target.max} ${exercise.measure}`)
        }

        const cap = maxStartKg(exercise, gentle)
        if (typeof startKg !== 'number' || !Number.isFinite(startKg) || startKg < 0 || startKg > cap) {
          fail(at, `Starting weight must be 0 to ${cap} kg`)
        } else if (exercise.load.kind === 'weight') {
          if (startKg === 0) fail(at, `${exercise.name} needs a starting weight`)
          if (!Number.isInteger(startKg * 2)) fail(at, 'Weight must be in steps of 0.5 kg')
          // Weights go up from what the person actually logged, never on a schedule.
          const first = firstWeight.get(exercise.id) ?? startKg
          firstWeight.set(exercise.id, first)
          if (startKg !== first) fail(at, 'Starting weight must stay the same across the plan')
        }

        return [
          {
            exerciseId: exercise.id,
            sets: sets as number,
            target: { min: min as number, max: max as number },
            startKg: startKg as number,
            ...(isReason(reason) && { reason }),
          },
        ]
      })
      return { name, exercises }
    })
    return { sessions }
  })

  // Rebuilt from checked fields only, so nothing unexpected reaches the database.
  return problems.length ? { ok: false, problems } : { ok: true, plan: { weeks } }
}
