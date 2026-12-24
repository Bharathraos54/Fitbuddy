import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXERCISES, getExercise } from '../lib/exercises/library.ts'
import type { Level, Place, StressArea } from '../lib/exercises/types.ts'
import {
  allowedExercises,
  checkPlan,
  maxStartKg,
  safeSwaps,
  type Plan,
  type PlanContext,
} from '../lib/safety/plan-rules.ts'
import { screen, type HealthFlag, type ScreeningAnswers } from '../lib/safety/screening.ts'

const PLACES: Place[] = ['large_gym', 'small_gym', 'home_dumbbells']
const NO_LIMITS = { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false }

const answers = (over: Partial<ScreeningAnswers> = {}): ScreeningAnswers => ({
  isAdult: true,
  flags: [],
  noneApply: true,
  ...over,
})
const flagged = (flag: HealthFlag, over: Partial<ScreeningAnswers> = {}) =>
  answers({ flags: [flag], noneApply: false, ...over })
const context = (over: Partial<PlanContext> = {}): PlanContext => ({
  place: 'large_gym',
  level: 2,
  daysPerWeek: 3,
  restrictions: NO_LIMITS,
  ...over,
})
function restrictionsFor(a: ScreeningAnswers) {
  const result = screen(a)
  assert.equal(result.outcome, 'ok')
  return result.outcome === 'ok' ? result.restrictions : NO_LIMITS
}
function planOf(ids: string[], ctx: PlanContext): Plan {
  const { gentle } = ctx.restrictions
  const exercises = ids.map(id => {
    const e = getExercise(id)!
    return {
      exerciseId: id,
      sets: e.measure === 'minutes' ? 1 : 2,
      target: { ...e.target },
      startKg: e.load.kind === 'weight' ? Math.min(e.load.startKg, maxStartKg(e, gentle)) : 0,
    }
  })
  return {
    weeks: Array.from({ length: 4 }, () => ({
      sessions: Array.from({ length: ctx.daysPerWeek }, () => ({
        name: 'Full body',
        exercises: structuredClone(exercises),
      })),
    })),
  }
}
const GOOD = ['leg-press', 'machine-chest-press', 'lat-pulldown', 'dead-bug']

// ─── Screening ───────────────────────────────────────────────

test('a healthy adult gets a normal plan', () => {
  assert.deepEqual(restrictionsFor(answers()), NO_LIMITS)
})

test('unanswered, unknown and under-18 answers never get a plan', () => {
  assert.equal(screen(answers({ noneApply: false })).outcome, 'incomplete')
  assert.equal(screen(answers({ flags: ['made_up' as HealthFlag] })).outcome, 'incomplete')
  assert.equal(screen(flagged('injury_or_pain')).outcome, 'incomplete')
  assert.equal(screen(answers({ isAdult: false })).outcome, 'not_eligible')
})

test('red flags stop the plan until a professional says yes, then it is gentle', () => {
  for (const flag of [
    'heart_or_chest_pain',
    'dizziness_or_fainting',
    'supervised_exercise_only',
    'recent_surgery',
    'pregnant_or_postnatal',
  ] as const) {
    assert.equal(screen(flagged(flag)).outcome, 'see_professional_first', flag)
    assert.equal(restrictionsFor(flagged(flag, { clearedByProfessional: true })).gentle, true, flag)
  }
})

test('ticking "none" as well does not cancel a red flag', () => {
  const result = screen(answers({ flags: ['heart_or_chest_pain'], noneApply: true }))
  assert.equal(result.outcome, 'see_professional_first')
})

test('pain in an area we cannot plan around needs a professional', () => {
  const result = screen(flagged('injury_or_pain', { injuryAreas: ['knee', 'other'] }))
  assert.equal(result.outcome, 'see_professional_first')
})

test('conditions add the right limits', () => {
  assert.equal(restrictionsFor(flagged('high_blood_pressure')).avoidStaticHolds, true)
  assert.equal(
    restrictionsFor(flagged('pregnant_or_postnatal', { clearedByProfessional: true })).avoidLyingFlat,
    true
  )
  assert.deepEqual(
    restrictionsFor(flagged('injury_or_pain', { injuryAreas: ['knee'] })).avoidStress,
    ['knee']
  )
})

// ─── Exercise choice ─────────────────────────────────────────

test('restricted exercises are never offered, including as swaps', () => {
  const ctx = context({
    level: 3,
    restrictions: { gentle: true, avoidStress: ['knee'], avoidLyingFlat: true, avoidStaticHolds: true },
  })
  const offered = EXERCISES.flatMap(e => safeSwaps(e, ctx).map(s => s.exercise))
  for (const e of [...allowedExercises(ctx), ...offered]) {
    assert.equal(e.level, 1, e.id)
    assert.ok(!e.stress.includes('knee') && !e.lyingFlat && !e.staticHold, e.id)
  }
})

test('every single injury area still leaves enough for a gentle session, anywhere', () => {
  const thin: string[] = []
  for (const place of PLACES) {
    for (const area of ['knee', 'lower_back', 'shoulder', 'wrist'] as StressArea[]) {
      const ctx = context({ place, restrictions: { ...NO_LIMITS, gentle: true, avoidStress: [area] } })
      const patterns = new Set(allowedExercises(ctx).map(e => e.pattern))
      if (patterns.size < 3) thin.push(`${place}/${area}: ${[...patterns]}`)
    }
  }
  assert.deepEqual(thin, [])
})

test('every level can train legs, push, pull and core in a gym', () => {
  for (const place of ['large_gym', 'small_gym'] as Place[]) {
    for (const level of [1, 2, 3] as Level[]) {
      const patterns = new Set(allowedExercises(context({ place, level })).map(e => e.pattern))
      for (const p of ['squat', 'hinge', 'push', 'pull', 'core'] as const) {
        assert.ok(patterns.has(p), `${place} level ${level} has no ${p}`)
      }
    }
  }
})

// ─── Plan checks ─────────────────────────────────────────────

test('a sensible plan passes and unexpected fields are dropped', () => {
  const ctx = context()
  const plan = planOf(GOOD, ctx) as Plan & { note?: string }
  plan.note = 'extra'
  const result = checkPlan(plan, ctx)
  assert.equal(result.ok, true)
  if (result.ok) assert.ok(!('note' in result.plan))
})

test('unsafe plans are rejected', () => {
  const ctx = context()
  type Change = (p: Plan) => void
  const first = (p: Plan) => p.weeks[0].sessions[0].exercises[0]
  const cases: Record<string, Change> = {
    'invented exercise': p => (first(p).exerciseId = 'dragon-flag'),
    'too heavy': p => (first(p).startKg = 61),
    'negative weight': p => (first(p).startKg = -5),
    'not a number': p => (first(p).startKg = NaN),
    'missing weight': p => (first(p).startKg = 0),
    'odd weight': p => (first(p).startKg = 20.3),
    'too many sets': p => (first(p).sets = 10),
    'too many reps': p => (first(p).target.max = 100),
    'reps backwards': p => (first(p).target = { min: 12, max: 8 }),
    'same exercise twice': p => (p.weeks[0].sessions[0].exercises[1] = { ...first(p) }),
    'weight rises on a schedule': p => (p.weeks[3].sessions[0].exercises[0].startKg = 40),
    'extra session': p => p.weeks[0].sessions.push(p.weeks[0].sessions[0]),
    'missing week': p => p.weeks.pop(),
    'empty session': p => (p.weeks[0].sessions[0].exercises = []),
    'too advanced': p =>
      (first(p).exerciseId = 'push-up'),
  }
  for (const [name, change] of Object.entries(cases)) {
    const plan = planOf(GOOD, ctx)
    change(plan)
    assert.equal(checkPlan(plan, ctx).ok, false, name)
  }
})

test('broken AI output is rejected without crashing', () => {
  for (const bad of [null, undefined, 'text', 42, [], {}, { weeks: null }, { weeks: [null, 1, {}, []] },
    { weeks: Array(4).fill({ sessions: Array(3).fill({ name: 'A', exercises: [null, 'x', {}] }) }) }]) {
    assert.equal(checkPlan(bad, context()).ok, false)
  }
})

test('days outside 2 to 4 are rejected', () => {
  for (const daysPerWeek of [0, 1, 5, 7, 2.5]) {
    const ctx = context({ daysPerWeek })
    assert.equal(checkPlan(planOf(GOOD, context()), ctx).ok, false)
  }
})

test('gentle plans have tighter limits', () => {
  const gentle = context({ restrictions: { ...NO_LIMITS, gentle: true } })
  assert.equal(checkPlan(planOf(GOOD, gentle), gentle).ok, true)

  const heavy = planOf(GOOD, gentle)
  heavy.weeks.forEach(w => w.sessions.forEach(s => (s.exercises[0].startKg = 40)))
  assert.equal(checkPlan(heavy, context()).ok, true)
  assert.equal(checkPlan(heavy, gentle).ok, false)

  const threeSets = planOf(GOOD, gentle)
  threeSets.weeks[0].sessions[0].exercises[0].sets = 3
  assert.equal(checkPlan(threeSets, gentle).ok, false)
})

test('pain in three or more areas needs a professional first', () => {
  const areas = ['knee', 'shoulder', 'wrist'] as const
  assert.equal(screen(flagged('injury_or_pain', { injuryAreas: [...areas] })).outcome, 'see_professional_first')
  assert.equal(screen(flagged('injury_or_pain', { injuryAreas: areas.slice(0, 2) })).outcome, 'ok')
})
