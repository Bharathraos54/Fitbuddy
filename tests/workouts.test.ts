import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getExercise } from '../lib/exercises/library.ts'
import type { StressArea } from '../lib/exercises/types.ts'
import { DAYS, PLACES } from '../lib/plans/answers.ts'
import { buildPlan, PLAN_TYPES } from '../lib/plans/engine.ts'
import { checkPlan, type PlanContext } from '../lib/safety/plan-rules.ts'
import { nextSlot, parseSet, parseSlot, plannedSession, workoutItems, type Workout } from '../lib/workouts/session.ts'

const AREAS: StressArea[] = ['knee', 'lower_back', 'shoulder', 'wrist']
const context = (over: Partial<PlanContext> = {}): PlanContext => ({
  place: 'large_gym',
  level: 2,
  daysPerWeek: 3,
  restrictions: { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false },
  ...over,
})
const plan = buildPlan('full', context())!
const first = { week: 1, position: 1 }
const session = plannedSession(plan, first)!
const done = (week: number, position: number, completed = true): Workout => ({
  id: `${week}-${position}`, week, position, completed_at: completed ? '2026-12-23T10:00:00Z' : null, swaps: {},
})

test('the plan waits: the next session is the first unfinished one', () => {
  assert.deepEqual(nextSlot(plan, []), first)
  assert.deepEqual(nextSlot(plan, [done(1, 1, false)]), first)
  assert.deepEqual(nextSlot(plan, [done(1, 1), done(1, 3)]), { week: 1, position: 2 })
  assert.deepEqual(nextSlot(plan, [done(1, 1), done(1, 2), done(1, 3)]), { week: 2, position: 1 })
  const all = plan.weeks.flatMap((w, i) => w.sessions.map((_, p) => done(i + 1, p + 1)))
  assert.equal(nextSlot(plan, all), null)
})

test('only whole, positive session addresses inside the plan are accepted', () => {
  for (const bad of [['0', '1'], ['1.5', '1'], ['x', '1'], [undefined, 1], [-1, 1]]) assert.equal(parseSlot(bad[0], bad[1]), null)
  assert.equal(plannedSession(plan, { week: 5, position: 1 }), undefined)
  assert.equal(plannedSession(plan, { week: 1, position: 4 }), undefined)
})

test('every swap on offer, for every kind of person, still passes the full plan check', () => {
  let swaps = 0
  const limits = [
    { gentle: false, avoidStress: [] as StressArea[], avoidLyingFlat: false, avoidStaticHolds: false },
    ...AREAS.map(a => ({ gentle: true, avoidStress: [a], avoidLyingFlat: false, avoidStaticHolds: false })),
    { gentle: true, avoidStress: [] as StressArea[], avoidLyingFlat: true, avoidStaticHolds: true },
  ]
  for (const place of PLACES) for (const level of [1, 2, 3] as const) for (const daysPerWeek of DAYS) for (const type of PLAN_TYPES) for (const restrictions of limits) {
    const ctx = { place, level, daysPerWeek, restrictions }
    const built = buildPlan(type, ctx)
    if (!built) continue
    for (const [w, week] of built.weeks.entries()) for (const [p, s] of week.sessions.entries()) {
      const slot = { week: w + 1, position: p + 1 }
      for (const { plannedId, options } of workoutItems(s, slot, type, {}, ctx)) for (const o of options) {
        const after = workoutItems(s, slot, type, { [plannedId]: o.id }, ctx)
        assert.equal(after.find(i => i.plannedId === plannedId)!.item.exerciseId, o.id)
        // Repeat the swapped session in every week, so weights stay constant across the plan.
        const swapped = { name: s.name, exercises: after.map(i => i.item) }
        const checked = checkPlan({ weeks: built.weeks.map(() => ({ sessions: Array(daysPerWeek).fill(swapped) })) }, ctx)
        assert.ok(checked.ok, `${plannedId} -> ${o.id}: ${JSON.stringify(!checked.ok && checked.problems)}`)
        swaps++
      }
    }
  }
  assert.ok(swaps > 1000, `only ${swaps} swaps checked`)
})

test('a swap can be undone, and never repeats an exercise already in the session', () => {
  const items = workoutItems(session, first, 'full', {}, context())
  const entry = items.find(i => i.options.length > 0)!
  const after = workoutItems(session, first, 'full', { [entry.plannedId]: entry.options[0].id }, context())
  const swapped = after.find(i => i.plannedId === entry.plannedId)!
  assert.deepEqual(swapped.options[0], { kind: 'planned', id: entry.plannedId, name: getExercise(entry.plannedId)!.name })
  const ids = session.exercises.map(e => e.exerciseId)
  for (const i of items) for (const o of i.options) assert.ok(!ids.includes(o.id))
  // The library can name one exercise as both the easier and the busy swap. Offer it once.
  for (const i of items) assert.equal(new Set(i.options.map(o => o.id)).size, i.options.length)
  // A saved swap to something already in the session is ignored.
  assert.equal(workoutItems(session, first, 'full', { [ids[0]]: ids[1] }, context())[0].item.exerciseId, ids[0])
})

test('saved swaps are dropped when limits change, and swaps are off when limits are unknown', () => {
  const [{ plannedId, options }] = workoutItems(session, first, 'full', {}, context())
  const knees = context({ restrictions: { gentle: true, avoidStress: ['knee'], avoidLyingFlat: false, avoidStaticHolds: false } })
  assert.ok(getExercise(options[0].id)!.stress.includes('knee'))
  assert.equal(workoutItems(session, first, 'full', { [plannedId]: options[0].id }, knees)[0].item.exerciseId, plannedId)
  assert.ok(workoutItems(session, first, 'full', { [plannedId]: options[0].id }, null).every((i, n) => i.options.length === 0 && i.item === session.exercises[n]))
  assert.equal(workoutItems(session, first, 'full', { [plannedId]: 'made-up' }, context())[0].item.exerciseId, plannedId)
})

test('only believable sets of exercises in this session are accepted', () => {
  const items = workoutItems(session, first, 'full', {}, context())
  const good = { exerciseId: items[0].item.exerciseId, setNumber: 1, amount: 10, weightKg: 22.5 }
  assert.deepEqual(parseSet(good, items), good)
  for (const bad of [
    { exerciseId: 'push-up' }, { setNumber: 0 }, { setNumber: 3 }, { setNumber: 1.5 }, { amount: 0 }, { amount: 101 },
    { weightKg: -1 }, { weightKg: 301 }, { weightKg: NaN }, { weightKg: '20' },
  ]) assert.equal(parseSet({ ...good, ...bad }, items), null, JSON.stringify(bad))
  const bodyweight = items.find(i => getExercise(i.item.exerciseId)!.load.kind === 'none')!
  assert.equal(parseSet({ ...good, exerciseId: bodyweight.item.exerciseId }, items), null)
  assert.equal(parseSet(null, items), null)
})
