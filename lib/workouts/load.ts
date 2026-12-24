import { getExercise } from '@/lib/exercises/library'
import type { Level, Place, StressArea } from '@/lib/exercises/types'
import { oneOf, SEXES, type Sex } from '@/lib/plans/answers'
import { isSplit, type PlanType } from '@/lib/plans/engine'
import { startGroup } from '@/lib/plans/weights'
import type { Plan, PlanContext } from '@/lib/safety/plan-rules'
import type { createClient } from '@/lib/supabase-server'
import { joinPast, pastByExercise, type Past, type SavedSet } from './progression'
import { plannedSession, workoutItems, type LoggedSet, type Workout } from './session'

type Db = Awaited<ReturnType<typeof createClient>>

export type Program = { id: string; plan_type: PlanType; days_per_week: number; plan: Plan }

/** Fails loudly, so a lost connection never looks like "you have no plan". */
function ok<T>({ data, error }: { data: T; error: { code: string } | null }): T {
  if (error) throw new Error(`Database error ${error.code}`)
  return data
}

export async function loadProgram(db: Db): Promise<{ program: Program; workouts: Workout[] } | null> {
  const program = ok(
    await db.from('programs').select('id, plan_type, days_per_week, plan').eq('is_active', true).maybeSingle<Program>()
  )
  if (!program) return null
  const workouts = ok(
    await db
      .from('workout_sessions')
      .select('id, week, position, completed_at, swaps')
      .eq('program_id', program.id)
      .returns<Workout[]>()
  )
  return { program, workouts: workouts ?? [] }
}

/** What a swap must respect. Null if anything is missing, which turns swaps off. */
export async function loadContext(db: Db, program: Program): Promise<PlanContext | null> {
  const [profile, limits] = await Promise.all([
    db.from('user_profiles').select('training_place, start_level, gender').maybeSingle<{ training_place: Place | null; start_level: Level | null; gender: string | null }>(),
    db.from('health_limits').select('gentle, avoid_stress, avoid_lying_flat, avoid_static_holds').maybeSingle<{
      gentle: boolean
      avoid_stress: StressArea[]
      avoid_lying_flat: boolean
      avoid_static_holds: boolean
    }>(),
  ])
  const [p, l] = [ok(profile), ok(limits)]
  if (!p?.training_place || !p.start_level || !l) return null
  const experienced = isSplit(program.plan_type)
  const sex: Sex = oneOf(SEXES, p.gender) ? p.gender : 'not_said'
  return {
    experienced,
    start: startGroup({ sex, experienced, level: p.start_level, gentle: l.gentle }),
    place: p.training_place,
    level: p.start_level,
    daysPerWeek: program.days_per_week,
    restrictions: {
      gentle: l.gentle,
      avoidStress: l.avoid_stress,
      avoidLyingFlat: l.avoid_lying_flat,
      avoidStaticHolds: l.avoid_static_holds,
    },
  }
}

export async function loadSets(db: Db, workoutId: string): Promise<LoggedSet[]> {
  const sets = ok(
    await db
      .from('session_sets')
      .select('exercise_id, set_number, reps, weight_kg, feel')
      .eq('session_id', workoutId)
      .order('set_number')
      .returns<LoggedSet[]>()
  )
  return sets ?? []
}

/** What they did in these workouts, by exercise. Fails loudly, so nobody is sent back to a starting weight by mistake. */
export async function loadPast(db: Db, program: Program, workouts: Workout[], ctx: PlanContext | null): Promise<Record<string, Past[]>> {
  const ids = workouts.filter(w => w.completed_at).map(w => w.id)
  if (ids.length === 0) return {}
  const sets = ok(
    await db
      .from('session_sets')
      .select('session_id, exercise_id, set_number, reps, weight_kg, feel')
      .in('session_id', ids)
      .order('set_number')
      .returns<SavedSet[]>()
  )
  return pastByExercise(workouts, sets ?? [], program.plan, program.plan_type, ctx?.restrictions.gentle ?? false, getExercise)
}

/**
 * What they did on earlier plans, so a new plan starts from the weights they reached.
 * Only call this for someone without health limits: old weights may no longer suit them.
 */
export async function loadEarlierPlans(db: Db, current: Program): Promise<Record<string, Past[]>> {
  const programs = ok(
    await db.from('programs').select('id, plan_type, days_per_week, plan').eq('is_active', false)
      .order('created_at', { ascending: false }).limit(3).returns<Program[]>()
  )
  const older = (programs ?? []).filter(p => p.id !== current.id)
  if (older.length === 0) return {}
  const workouts = ok(
    await db.from('workout_sessions').select('id, program_id, week, position, completed_at, swaps')
      .in('program_id', older.map(p => p.id)).not('completed_at', 'is', null)
      .returns<(Workout & { program_id: string })[]>()
  )
  const each = await Promise.all(older.map(p => loadPast(db, p, (workouts ?? []).filter(w => w.program_id === p.id), null)))
  return each.reduce(joinPast, {})
}

/** An unfinished workout from the current plan, ready to change. Null if it isn't one. */
export async function loadOpenWorkout(db: Db, id: string) {
  const loaded = await loadProgram(db)
  const workout = loaded?.workouts.find(w => w.id === id && !w.completed_at)
  const session = loaded && workout && plannedSession(loaded.program.plan, workout)
  if (!session) return null
  const ctx = await loadContext(db, loaded.program)
  return { workout, items: workoutItems(session, workout, loaded.program.plan_type, workout.swaps, ctx) }
}
