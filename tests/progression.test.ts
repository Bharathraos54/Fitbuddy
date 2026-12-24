import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXERCISES, getExercise } from '../lib/exercises/library.ts'
import { buildPlan, prescribe } from '../lib/plans/engine.ts'
import { weeklyGoal } from '../lib/workouts/progress.ts'
import type { Workout } from '../lib/workouts/session.ts'
import { FEELS, joinPast, knowsIt, nextStep, pastByExercise, type Feel, type Past } from '../lib/workouts/progression.ts'

const now = '2026-12-23T10:00:00Z'
const press = getExercise('leg-press')!
const item = prescribe(press, 'full', false, 1)
// Going from 40 kg to 45 kg is a small jump. The big ones have their own test.
const KG = 40
const may = { mayGoUp: true, now }
type Over = { kg?: number; feel?: Feel | null; at?: string; planned?: number; id?: string }
const past = (reps: number[], { kg = KG, feel = 'right', at = '2026-12-21T10:00:00Z', planned = reps.length, id = 'leg-press' }: Over = {}): Past => ({
  at, setsPlanned: planned, sets: reps.map((r, i) => ({ exercise_id: id, set_number: i + 1, reps: r, weight_kg: kg, feel })),
})
const top = [12, 12, 12]

test('the first time, start at the plan’s weight', () => {
  assert.deepEqual(nextStep(press, item, [], may), { kind: 'start', kg: 20, amount: 8, why: null })
})

test('weight goes up one step after the top of the range twice, or once when it felt easy', () => {
  const twice = nextStep(press, item, [past(top), past(top)], may)
  assert.deepEqual([twice.kind, twice.kg, twice.amount], ['up', 45, 8])
  assert.match(twice.why!, /12 reps on every set at 40 kg, twice in a row\. Try 45 kg/)
  assert.equal(nextStep(press, item, [past(top, { feel: 'easy' })], may).kg, 45)
  assert.equal(nextStep(press, item, [past(top, { feel: null }), past(top, { feel: null })], may).kind, 'up')
})

test('otherwise the weight stays', () => {
  const stays: [string, Past[]][] = [
    ['top once, just right', [past(top)]],
    ['easy, but short of the top', [past([12, 12, 11], { feel: 'easy' })]],
    ['hard, even at the top twice', [past(top, { feel: 'hard' }), past(top)]],
    ['a set was skipped', [past([12, 12], { feel: 'easy', planned: 3 })]],
    ['top twice, but not in a row', [past(top), past([9, 9, 9]), past(top)]],
    ['the time before was lighter', [past(top, { kg: 45 }), past(top, { kg: 40 })]],
    ['a long break', [past(top, { feel: 'easy', at: '2026-11-20T10:00:00Z' })]],
  ]
  for (const [name, sessions] of stays) {
    const next = nextStep(press, item, sessions, may)
    assert.equal(next.kind, 'hold', name)
    assert.equal(next.kg, sessions[0].sets[0].weight_kg, name)
    assert.ok(next.why, name)
  }
})

test('one heavier set does not count as the working weight', () => {
  const mixed = past(top, { feel: 'easy' })
  mixed.sets[2].weight_kg = 60
  assert.equal(nextStep(press, item, [mixed], may).kg, 45)
})

test('for every exercise and history: never more than one step up, and never up when it is not allowed', () => {
  let checked = 0
  for (const e of EXERCISES) for (const week of [0, 1]) {
    const planned = prescribe(e, 'full', false, week)
    const { min, max } = planned.target
    const kg = e.load.kind === 'weight' ? e.load.startKg : 0
    for (const feel of [...FEELS, null]) for (const reps of [1, min, max, max + 5]) for (const before of [min, max]) {
      const sessions = [past(Array(planned.sets).fill(reps), { kg, feel }), past(Array(planned.sets).fill(before), { kg })]
      const next = nextStep(e, planned, sessions, { ...may, harder: 'Something harder' })
      const step = e.load.kind === 'weight' ? e.load.stepKg : 0
      assert.ok(next.kg === kg || (next.kind === 'up' && next.kg === kg + step), e.id)
      assert.ok(next.amount >= min && next.amount <= max + 3 && next.why, e.id)
      if (feel === 'hard' || reps < max) assert.equal(next.kind, 'hold', e.id)
      const gentle = nextStep(e, planned, sessions, { ...may, mayGoUp: false, harder: 'Something harder' })
      assert.ok(gentle.kind === 'hold' && gentle.kg === kg && !gentle.why!.includes('harder'), e.id)
      checked++
    }
  }
  assert.ok(checked > 2000)
})

test('a big jump in weight needs a few more reps first, whoever it is', () => {
  // 10 kg to 15 kg is 50%.
  const chest = getExercise('machine-chest-press')!
  const p = prescribe(chest, 'full', false, 1)
  const at = (reps: number, kg: number, feel: Feel = 'easy') => nextStep(chest, p, [past([reps, reps, reps], { kg, feel, id: chest.id })], may)
  const early = at(12, 10)
  assert.deepEqual([early.kind, early.kg], ['hold', 10])
  assert.match(early.why!, /big jump, so build up to 15 reps/)
  assert.deepEqual([at(15, 10).kind, at(15, 10).kg], ['up', 15])
  assert.equal(at(12, 25).kg, 30) // exactly 20%: no extra reps
  assert.equal(at(15, 10, 'hard').kind, 'hold')
})

test('experienced people are told to use the weight they know, first time only', () => {
  const first = nextStep(press, item, [], { ...may, experienced: true })
  assert.match(first.why!, /usual weight for 8 to 12 reps/)
  assert.equal(nextStep(getExercise('plank')!, prescribe(getExercise('plank')!, 'full', false, 1), [], { ...may, experienced: true }).why, null)
  assert.ok(!/usual/.test(nextStep(press, item, [past([9, 9, 9])], { ...may, experienced: true }).why!))
})

test('a new plan carries on from the weights of the last one', () => {
  const joined = joinPast({ 'leg-press': [past([10])] }, { 'leg-press': [past(top, { kg: 35 })], 'lat-pulldown': [past([8], { id: 'lat-pulldown' })] })
  assert.deepEqual(joined['leg-press'].map(p => p.sets[0].weight_kg), [KG, 35])
  assert.equal(joined['lat-pulldown'].length, 1)
  assert.equal(nextStep(press, item, joinPast({}, joined)['leg-press'], may).kg, KG)
})

test('exercises without a weight point to a harder version, less help, or stay', () => {
  const at = (id: string, harder?: string) => {
    const e = getExercise(id)!
    const p = prescribe(e, 'full', false, 1)
    return nextStep(e, p, [past(Array(p.sets).fill(p.target.max), { kg: 0, feel: 'easy', id })], { ...may, harder })
  }
  assert.match(at('incline-push-up', 'Knee push-up').why!, /swap to Knee push-up/)
  assert.equal(at('incline-push-up').kind, 'hold')
  assert.match(at('assisted-pull-up').why!, /less help/)
})

const standard = (supported: boolean) =>
  buildPlan('full', { place: 'large_gym', level: 2, daysPerWeek: 3, restrictions: { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false } }, supported)!

test('an exercise planned for 2 sets moves up after 2, swapped or not', () => {
  const plan = standard(true)
  // Week 2, session 2 is Strength A.
  assert.equal(plan.weeks[1].sessions[1].exercises.find(x => x.exerciseId === 'dead-bug')?.sets, 2)
  for (const [id, swaps] of [['dead-bug', {}], ['pallof-press', { 'dead-bug': 'pallof-press' }]] as [string, Workout['swaps']][]) {
    const w: Workout = { id: 'a', week: 2, position: 2, completed_at: '2026-12-21T10:00:00Z', swaps }
    const e = getExercise(id)!
    const sets = [1, 2].map(n => ({ session_id: 'a', exercise_id: id, set_number: n, reps: e.target.max + 3, weight_kg: 5, feel: 'easy' as const }))
    const got = pastByExercise([w], sets, plan, 'full', false, getExercise)
    assert.equal(got[id][0].setsPlanned, 2)
    assert.match(nextStep(e, { ...prescribe(e, 'full', false, 1), sets: 2 }, got[id], { ...may, harder: 'Plank' }).kind, /up/)
  }
})

test('history is per exercise, newest first, finished sessions only, with that week’s number of sets', () => {
  const w = (id: string, week: number, completed_at: string | null) => ({ id, week, position: 1, completed_at, swaps: {} })
  const s = (session_id: string, set_number: number) => ({ session_id, exercise_id: 'leg-press', set_number, reps: 10, weight_kg: 20 })
  const got = pastByExercise(
    [w('a', 1, '2026-12-01T10:00:00Z'), w('b', 2, '2026-12-08T10:00:00Z'), w('c', 2, null)],
    [s('a', 2), s('a', 1), s('b', 1), s('c', 1)], standard(false), 'full', false, getExercise
  )
  assert.deepEqual(got['leg-press'].map(p => [p.at.slice(8, 10), p.setsPlanned, p.sets.map(x => x.set_number)]), [['08', 3, [1]], ['01', 2, [1, 2]]])
})

const day = (d: number, hour = 12) => new Date(2026, 2, d, hour) // March, so the UK clock change is inside

test('weeks start with the first workout, and rest days never count against anyone', () => {
  assert.equal(weeklyGoal([], 3, day(1)), null)
  const first = weeklyGoal([day(4)], 3, day(4))!
  assert.deepEqual(first.thisWeek, { done: 1, toGo: 2, daysLeft: 7 })
  assert.deepEqual(first.weeks.map(w => w.state), ['now', 'ahead', 'ahead', 'ahead'])
  assert.equal(weeklyGoal([day(4)], 3, day(10, 23))!.thisWeek.daysLeft, 1)
  assert.equal(weeklyGoal([day(4)], 3, day(11, 0))!.weeks[1].state, 'now')
})

test('goals met and missed are counted per week, including across a clock change', () => {
  const p = weeklyGoal([day(4), day(6), day(8), day(12), day(25, 23), day(27), day(31, 1)], 3, day(31))!
  assert.deepEqual(p.weeks.map(w => w.done), [3, 1, 0, 3])
  assert.deepEqual([p.goalsMet, p.thisWeek.toGo, p.thisWeek.daysLeft, p.overtime], [2, 0, 1, false])
  const later = weeklyGoal([day(4)], 3, new Date(2026, 3, 2))!
  assert.deepEqual([later.overtime, later.thisWeek.done, later.weeks.every(w => w.state === 'past')], [true, 0, true])
})

test('instructions fold away from the third time someone does an exercise', () => {
  const once = { at: '2026-12-01T10:00:00Z', sets: [], setsPlanned: 2 }
  assert.equal(knowsIt([]), false)
  assert.equal(knowsIt([once]), false)
  assert.equal(knowsIt([once, once]), true)
})
