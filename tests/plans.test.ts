import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROFILES } from '../evals/beginner-plans/profiles.ts'
import { EXERCISES, getExercise } from '../lib/exercises/library.ts'
import type { Level, StressArea } from '../lib/exercises/types.ts'
import { DAYS, GOALS, levelFrom, parseAnswers, PLACES } from '../lib/plans/answers.ts'
import { planSchema, readPlan, SYSTEM_PROMPT, userPrompt, writePlan, type PlanInput } from '../lib/plans/ai.ts'
import { bodyBands, bodyEffects } from '../lib/plans/body.ts'
import { createDraft, parseSave } from '../lib/plans/draft.ts'
import {
  buildOptions,
  buildPlan,
  PLAN_TYPES,
  recommend,
  sessionMinutes,
  type PlanType,
  type StandardType,
} from '../lib/plans/engine.ts'
import { REASON_KEYS, REASONS } from '../lib/exercises/reasons.ts'
import { checkQuality } from '../lib/plans/quality.ts'
import { checkPlan, type PlanContext } from '../lib/safety/plan-rules.ts'
import type { Restrictions } from '../lib/safety/screening.ts'

const NO_LIMITS: Restrictions = { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false }
const AREAS: StressArea[] = ['knee', 'lower_back', 'shoulder', 'wrist']
const LEVELS: Level[] = [1, 2, 3]
const subsets = AREAS.reduce<StressArea[][]>((all, a) => [...all, ...all.map(s => [...s, a])], [[]])

const context = (over: Partial<PlanContext> = {}): PlanContext => ({
  place: 'large_gym',
  level: 2,
  daysPerWeek: 3,
  restrictions: NO_LIMITS,
  ...over,
})
const request = (over: object = {}, health: object = {}) => ({
  goal: 'muscle',
  experience: 'new',
  sex: 'not_said',
  days: 3,
  place: 'large_gym',
  body: { age: 30, heightCm: 170, weightKg: 65 },
  ability: { pushUps: 1, squats: 1, plank: 1 },
  health: { consent: true, flags: [], noneApply: true, ...health },
  ...over,
})
const draftFor = async (input: unknown) => {
  const result = await createDraft(parseAnswers(input)!)
  assert.equal(result.outcome, 'ok')
  return result.outcome === 'ok' ? result.draft : assert.fail()
}

test('every healthy combination gets three safe plans', () => {
  for (const goal of GOALS) for (const place of PLACES) for (const level of LEVELS) for (const daysPerWeek of DAYS) {
    const ctx = context({ place, level, daysPerWeek })
    const built = buildOptions(goal, ctx)
    assert.ok(built)
    assert.deepEqual(built.options.map(o => o.type).sort(), [...PLAN_TYPES].sort())
    for (const o of built.options) assert.ok(checkPlan(o.plan, ctx).ok)
  }
})

test('every mix of restrictions gives one gentle plan that respects them, or none', () => {
  let none = 0
  for (const place of PLACES) for (const daysPerWeek of DAYS) for (const avoidStress of subsets)
    for (const avoidLyingFlat of [false, true]) for (const avoidStaticHolds of [false, true]) {
      const ctx = context({ place, daysPerWeek, restrictions: { gentle: true, avoidStress, avoidLyingFlat, avoidStaticHolds } })
      const built = buildOptions('fat', ctx)
      if (!built) { none++; continue }
      assert.deepEqual(built.options.map(o => o.type), ['short'])
      for (const week of built.options[0].plan.weeks) for (const s of week.sessions) for (const item of s.exercises) {
        const e = getExercise(item.exerciseId)!
        assert.equal(e.level, 1)
        assert.ok(!e.stress.some(a => avoidStress.includes(a)))
        assert.ok(!(avoidLyingFlat && e.lyingFlat) && !(avoidStaticHolds && e.staticHold))
      }
    }
  assert.equal(none, 0)
})

test('strength sessions cover legs, push and pull when the person has no limits', () => {
  const missing = new Set<string>()
  for (const place of PLACES) for (const level of LEVELS) for (const type of PLAN_TYPES) {
    const plan = buildPlan(type, context({ place, level, daysPerWeek: 2 }))!
    const patterns = plan.weeks.slice(0, 2).flatMap(w => w.sessions).flatMap(s => s.exercises).map(x => getExercise(x.exerciseId)!.pattern)
    for (const [name, group] of Object.entries({
      legs: ['squat', 'lunge', 'leg_isolation'], push: ['push', 'overhead_push'], pull: ['pull'],
    })) if (!patterns.some(p => group.includes(p))) missing.add(`${place} level ${level}: ${name}`)
  }
  // Known gap: the library has no first-timer pull exercise for home. See docs/safety-rules.md.
  assert.deepEqual([...missing], ['home_dumbbells level 1: pull'])
})

test('week 1 is lighter on sets, and A and B alternate across weeks', () => {
  const plan = buildPlan('full', context())!
  assert.deepEqual(plan.weeks.map(w => w.sessions.map(s => s.name.at(-1)).join('')), ['ABA', 'BAB', 'ABA', 'BAB'])
  assert.ok(plan.weeks[0].sessions[0].exercises.every(e => e.sets === 2))
  assert.ok(plan.weeks[1].sessions[0].exercises.every(e => e.sets === 3))
})

test('session lengths match what the plans promise', () => {
  for (const place of PLACES) for (const level of LEVELS) for (const type of PLAN_TYPES) for (const daysPerWeek of DAYS) {
    for (const w of buildPlan(type, context({ place, level, daysPerWeek }))!.weeks) for (const s of w.sessions) {
      const minutes = sessionMinutes(s)
      assert.ok(minutes >= 20 && minutes <= (type === 'short' ? 35 : 50), `${place} ${type} ${s.name}: ${minutes}`)
    }
  }
})

test('the recommendation follows goal, days and health limits', () => {
  assert.equal(recommend('muscle', 3, false).type, 'full')
  assert.equal(recommend('fat', 3, false).type, 'cardio')
  assert.equal(recommend('fat', 2, false).type, 'full')
  for (const goal of GOALS) assert.equal(recommend(goal, 4, true).type, 'short')
})

test('the weakest ability answer decides the level', () => {
  assert.equal(levelFrom({ pushUps: 0, squats: 3, plank: 3 }), 1)
  assert.equal(levelFrom({ pushUps: 1, squats: 1, plank: 1 }), 2)
  assert.equal(levelFrom({ pushUps: 3, squats: 2, plank: 2 }), 3)
  assert.equal(levelFrom({ pushUps: 3, squats: 1, plank: 3 }), 2)
})

test('bad or unconsented answers are rejected', () => {
  assert.ok(parseAnswers(request()))
  for (const bad of [
    null, 'x', {}, request({ days: 7 }), request({ goal: 'abs' }), request({ place: 'moon' }),
    request({ ability: { pushUps: 9, squats: 1, plank: 1 } }),
    request({}, { consent: false }), request({}, { flags: ['made_up'] }), request({}, { flags: 'none' }),
    request({}, { injuryAreas: ['soul'] }),
  ]) assert.equal(parseAnswers(bad), null)
})

// ─── Plan quality ────────────────────────────────────────────

test('our standard plans pass the quality checks too', () => {
  const failed = new Set<string>()
  for (const place of PLACES) for (const level of LEVELS) for (const type of PLAN_TYPES) for (const daysPerWeek of DAYS)
    for (const supported of [false, true]) {
      const ctx = context({ place, level, daysPerWeek })
      for (const p of checkQuality(buildPlan(type, ctx, supported)!, ctx, type, supported)) {
        failed.add(`${place} L${level} ${type} ${supported ? 'supported' : ''}: ${p.message}`)
      }
    }
  assert.deepEqual([...failed], [])
})

test('every exercise has a reason that is true of it', () => {
  for (const e of EXERCISES) assert.ok(REASON_KEYS.some(k => REASONS[k].fits(e)), e.id)
})

test('heavier people get a gentler standard plan', () => {
  for (const level of LEVELS) for (const type of PLAN_TYPES) {
    const sessions = buildPlan(type, context({ level }), true)!.weeks[1].sessions.concat(buildPlan(type, context({ level }), true)!.weeks[2].sessions)
    const items = sessions.flatMap(s => s.exercises)
    assert.ok(items.some(x => x.exerciseId === 'seated-leg-curl'))
    assert.ok(!items.some(x => x.exerciseId === 'dumbbell-romanian-deadlift'))
    for (const x of items) if (getExercise(x.exerciseId)!.pattern === 'core') assert.equal(x.sets, 2)
  }
  // Everyone else keeps the usual plan.
  const usual = buildPlan('full', context())!.weeks[1].sessions.flatMap(s => s.exercises)
  assert.ok(usual.some(x => x.exerciseId === 'dumbbell-romanian-deadlift'))
  assert.ok(usual.every(x => x.sets === 3))
})

// ─── AI plans ────────────────────────────────────────────────

const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  goal: 'muscle', days: 3, place: 'large_gym', level: 2, type: 'full', age: 'under_65', size: 'middle', ...over,
})
type Item = { exerciseId: string; sets: number; min: number; max: number; reason: string }
type Answer = Record<'strengthA' | 'strengthB' | 'cardio', Item[]>

/** A good answer, made from the standard plan. */
function goodAnswer(i: PlanInput): Answer {
  const plan = buildPlan(i.type as StandardType, context({ place: i.place, level: i.level, daysPerWeek: i.days }), i.size === 'higher')!
  const sessions = plan.weeks.slice(1, 3).flatMap(w => w.sessions)
  const of = (name: string): Item[] =>
    (sessions.find(s => s.name === name)?.exercises ?? []).map(x => ({
      exerciseId: x.exerciseId, sets: x.sets, ...x.target,
      reason: REASON_KEYS.find(k => REASONS[k].fits(getExercise(x.exerciseId)!))!,
    }))
  // Our standard cardio day at home borrows a leg exercise. The AI is asked for cardio and core only.
  const cardio = of('Cardio and core').filter(x => ['cardio', 'core'].includes(getExercise(x.exerciseId)!.pattern))
  if (cardio.length === 2) cardio.push({ exerciseId: 'dead-bug', sets: 1, min: 5, max: 10, reason: 'core' })
  return { strengthA: of('Strength A'), strengthB: of('Strength B'), cardio }
}
const problemsWith = (change: (a: Answer) => void, i = input()) => {
  const answer = goodAnswer(i)
  change(answer)
  const read = readPlan(JSON.stringify(answer), i)
  return read.ok ? [] : read.problems
}

test('a good AI answer becomes a full plan, for every kind of person it is asked about', () => {
  for (const place of PLACES) for (const level of LEVELS) for (const type of PLAN_TYPES) for (const days of DAYS) for (const size of ['middle', 'higher'] as const) {
    const i = input({ place, level, type: type as PlanType, days, size })
    const read = readPlan(JSON.stringify(goodAnswer(i)), i)
    assert.ok(read.ok, `${place} ${level} ${type} ${days} ${size}: ${read.ok || read.problems.join(' ')}`)
    assert.equal(read.plan.weeks.length, 4)
    // Week 1 is lighter, and weights are ours.
    for (const x of read.plan.weeks[0].sessions.flatMap(s => s.exercises)) {
      const e = getExercise(x.exerciseId)!
      assert.ok(x.sets <= 2)
      assert.equal(x.startKg, e.load.kind === 'weight' ? e.load.startKg : 0)
    }
  }
})

test('unsafe or unbalanced AI answers are caught, and the problem is named', () => {
  const caught = (change: (a: Answer) => void, expected: RegExp, i = input()) =>
    assert.match(problemsWith(change, i).join('\n'), expected)
  const swap = (from: string, to: string) => (a: Answer) => {
    const x = [...a.strengthA, ...a.strengthB].find(y => y.exerciseId === from)!
    const e = getExercise(to)!
    Object.assign(x, { exerciseId: to, ...e.target, reason: REASON_KEYS.find(k => REASONS[k].fits(e)) })
  }
  caught(a => { a.strengthA[0].exerciseId = 'barbell-squat' }, /not on the list/) // invented
  caught(swap('machine-chest-press', 'push-up'), /Push-up is not suitable/) // too hard
  caught(swap('leg-press', 'goblet-squat'), /not suitable/, input({ level: 1 }))
  caught(a => { a.strengthA[0].sets = 5 }, /Strength A, leg-press: Sets must be 1 to 3/)
  caught(a => { a.strengthA[0].max = 30 }, /Target must be within 8 to 12/)
  caught(a => { a.strengthA[1] = { ...a.strengthA[0] } }, /appears twice/)
  caught(a => { a.strengthA = a.strengthA.filter(x => getExercise(x.exerciseId)!.pattern !== 'pull') }, /Needs a pull exercise/)
  caught(a => { a.strengthA.reverse() }, /Order must be/)
  caught(a => { a.strengthA[0].reason = 'pulling' }, /reason is not true/) // false claim
  caught(a => { a.strengthA[0].reason = 'melts fat' }, /reason is not true/)
  caught(a => { delete (a.strengthA[0] as Partial<Item>).reason }, /needs a reason/)
  caught(swap('leg-extension', 'step-up'), /more supportive/, input({ size: 'higher' }))
  caught(a => { a.strengthA.push(...a.strengthB) }, /Must have 3 to 6|twice/)
  caught(a => { a.cardio = a.strengthA }, /must have cardio/, input({ type: 'cardio' }))
  caught(a => { a.strengthA[0].sets = 2 }, /Leg press needs 3 sets/, input({ level: 1 }))
  caught(a => {
    a.strengthA.splice(4, 0, { exerciseId: 'biceps-curl', sets: 2, min: 8, max: 12, reason: 'smaller_muscles' })
  }, /at most 5 exercises/, input({ level: 3 }))
  // At home, balance is harder without help. Strong beginners can have it.
  const home = { place: 'home_dumbbells' } as const
  caught(swap('step-up', 'reverse-lunge'), /Reverse lunge needs a lot of balance/, input(home))
  assert.deepEqual(problemsWith(swap('step-up', 'reverse-lunge'), input({ ...home, level: 3 })), [])
  caught(a => { a.cardio[0].min = 5 }, /at least 20 minutes of cardio/, input({ goal: 'fat', type: 'cardio' }))
  assert.equal(readPlan('not json', input()).ok, false)
  assert.equal(readPlan('null', input()).ok, false)
})

test('the AI gets one retry with the problems, then the standard plan is used', async () => {
  const good = JSON.stringify(goodAnswer(input()))
  const bad = JSON.stringify({ ...goodAnswer(input()), strengthA: [] })
  const run = async (...answers: (string | null)[]) => {
    const asked: (string | undefined)[] = []
    const plan = await writePlan(input(), async retry => { asked.push(retry); return answers[asked.length - 1] })
    return { plan, asked }
  }
  assert.equal((await run(good)).asked.length, 1)
  const fixed = await run(bad, good)
  assert.ok(fixed.plan)
  assert.match(fixed.asked[1]!, /Strength A: Must have 3 to 6 exercises/)
  const never = await run(bad, bad, good)
  assert.equal(never.plan, null)
  assert.equal(never.asked.length, 2)
  assert.equal((await run(null, good)).plan, null)
})

test('the AI never hears about health, exact body numbers, or exercises that do not suit', async () => {
  const calls: PlanInput[] = []
  const write = async (i: PlanInput) => { calls.push(i); return null }
  const ask = (over: object, health: object = {}) => createDraft(parseAnswers(request(over, health))!, write)
  for (const flag of ['high_blood_pressure', 'diabetes', 'other_condition']) await ask({}, { flags: [flag], noneApply: false })
  assert.equal(calls.length, 0)

  await ask({ body: { age: 71, heightCm: 163, weightKg: 97.5 } })
  await ask({ goal: 'fat', body: { age: 29, heightCm: 183, weightKg: 52 } })
  await ask({ body: { age: 29, heightCm: null, weightKg: null } })
  assert.deepEqual(calls.map(c => [c.age, c.size, c.level, c.goal]), [
    ['65_plus', 'higher', 1, 'muscle'], ['under_65', 'lower', 2, 'fit'], ['under_65', 'not_given', 2, 'muscle'],
  ])
  assert.deepEqual(Object.keys(calls[0]).sort(), ['age', 'days', 'goal', 'level', 'place', 'size', 'type'])

  const text = SYSTEM_PROMPT + userPrompt(calls[0])
  for (const secret of ['71', '163', '97.5', 'BMI', 'obes', 'goblet-squat']) assert.ok(!text.includes(secret), secret)
  // Stored separately by the API, so it must not depend on the person.
  assert.deepEqual(planSchema(calls[0]), planSchema(calls[2]))
})

test('bands follow the same cut-offs as the rules', () => {
  const band = (age: number, heightCm: number | null, weightKg: number | null) => {
    const b = { age, heightCm, weightKg }
    return bodyBands(b, bodyEffects(b))
  }
  assert.deepEqual(band(64, 170, 65), { age: 'under_65', size: 'middle' })
  assert.deepEqual(band(65, 200, 110), { age: '65_plus', size: 'higher' }) // exactly 27.5
  assert.deepEqual(band(30, 200, 73.9), { age: 'under_65', size: 'lower' })
  assert.deepEqual(band(30, null, null), { age: 'under_65', size: 'not_given' })
})

test('an AI plan is recommended, can be saved, and never skips the checks', async () => {
  const answers = parseAnswers(request())!
  const read = readPlan(JSON.stringify(goodAnswer(input())), input())
  assert.ok(read.ok)
  const result = await createDraft(answers, async () => read)
  assert.ok(result.outcome === 'ok')
  assert.deepEqual(result.draft.options.map(o => o.source), ['ai', 'template', 'template'])
  const saved = parseSave({ draft: result.draft, type: 'full' })
  assert.equal(saved?.source, 'ai')
  assert.ok(saved.plan.weeks[0].sessions[0].exercises[0].reason)

  const unsafe = structuredClone(read.plan)
  unsafe.weeks[0].sessions[0].exercises[0].sets = 9
  for (const write of [async () => ({ type: 'full' as const, plan: unsafe }), async () => null, async () => { throw new Error('timeout') }]) {
    const fallback = await createDraft(answers, write)
    assert.ok(fallback.outcome === 'ok' && fallback.draft.options.every(o => o.source === 'template'))
  }
})

// ─── Drafts and saving ───────────────────────────────────────

test('people who need a professional first get no plan', async () => {
  const result = await createDraft(parseAnswers(request({}, { flags: ['recent_surgery'], noneApply: false }))!)
  assert.equal(result.outcome, 'see_professional_first')
  assert.ok(!('draft' in result))
})

test('a draft holds limits, never the health answers', async () => {
  const draft = await draftFor(request({}, { flags: ['injury_or_pain', 'diabetes'], injuryAreas: ['knee'], noneApply: false }))
  const text = JSON.stringify({ ...draft, messages: [] })
  for (const word of ['injury', 'diabetes', 'flags', 'pushUps']) assert.ok(!text.includes(word), word)
  assert.deepEqual(draft.restrictions.avoidStress, ['knee'])
})

test('saving accepts a real draft and rejects a tampered one', async () => {
  const draft = await draftFor(request({}, { flags: ['injury_or_pain'], injuryAreas: ['knee'], noneApply: false }))
  const save = { draft, type: draft.options[0].type }
  const parsed = parseSave(save)
  assert.ok(parsed)
  assert.equal(parsed.primaryGoal, 'build_muscle')
  assert.ok(!('routines' in parsed))

  const tamper = (change: (s: typeof save) => void) => {
    const copy = structuredClone(save)
    change(copy)
    return parseSave(copy)
  }
  assert.equal(parseSave(null), null)
  assert.equal(tamper(s => { s.type = 'full' }), null)
  assert.equal(tamper(s => { s.draft.options[0].plan.weeks[0].sessions[0].exercises[0].startKg = 100 }), null)
  assert.equal(tamper(s => { s.draft.options[0].plan.weeks[0].sessions[0].exercises[0].exerciseId = 'leg-press' }), null)
  assert.equal(tamper(s => { s.draft.restrictions.avoidStress = ['soul' as StressArea] }), null)
  assert.equal(tamper(s => { s.draft.restrictions.gentle = false }), null)
})

// ─── Age, height and weight ──────────────────────────────────

const body = (age: number, heightCm: number | null = null, weightKg: number | null = null) => ({ body: { age, heightCm, weightKg } })
const strong = { ability: { pushUps: 3, squats: 3, plank: 3 } }
const idsOf = (d: { options: { plan: { weeks: { sessions: { exercises: { exerciseId: string }[] }[] }[] } }[] }) =>
  d.options.flatMap(o => o.plan.weeks.flatMap(w => w.sessions.flatMap(s => s.exercises.map(e => e.exerciseId))))

test('height and weight are optional together, and nonsense is rejected', () => {
  assert.ok(parseAnswers(request(body(30))))
  for (const bad of [body(12), body(30.5), body(130), body(30, 170), body(30, null, 70), body(30, 17, 70), body(30, 170, 900), { body: undefined }]) {
    assert.equal(parseAnswers(request(bad)), null)
  }
})

test('under 18s get no plan', async () => {
  assert.equal((await createDraft(parseAnswers(request(body(17)))!)).outcome, 'not_eligible')
  const draft = await draftFor(request())
  assert.equal(parseSave({ draft: { ...draft, body: { ...draft.body, age: 17 } }, type: 'full' }), null)
})

test('65 and over start on first-timer exercises, however strong', async () => {
  assert.equal((await draftFor(request({ ...strong, ...body(64) }))).level, 3)
  const draft = await draftFor(request({ ...strong, ...body(65) }))
  assert.equal(draft.level, 1)
  assert.ok(idsOf(draft).every(id => getExercise(id)!.level === 1))
  assert.match(draft.messages[0], /65 or over/)
  assert.equal(parseSave({ draft: { ...draft, level: 3 }, type: 'full' }), null)
})

test('heavier people get supported exercises, and every combination still works', async () => {
  const heavy = idsOf(await draftFor(request(body(30, 170, 100))))
  for (const id of ['step-up', 'plank', 'incline-push-up']) assert.ok(!heavy.includes(id), id)
  assert.ok(idsOf(await draftFor(request(body(30, 170, 65)))).includes('step-up'))
  for (const goal of GOALS) for (const place of PLACES) for (const days of DAYS) for (const b of [body(30, 170, 120), body(70, 170, 120), body(70)]) {
    const draft = await draftFor(request({ goal, place, days, ...b }))
    assert.equal(draft.options.length, 3)
    for (const o of draft.options) assert.ok(parseSave({ draft, type: o.type }))
  }
})

test('nobody underweight is given a fat-loss plan', async () => {
  const draft = await draftFor(request({ goal: 'fat', ...body(25, 175, 50) }))
  assert.deepEqual(draft.options.map(o => o.type), ['full', 'short'])
  assert.match(draft.messages[0], /See a GP/)
})

// ─── Eval profiles ───────────────────────────────────────────

test('the eval profiles are people the app could really ask the AI about', () => {
  assert.equal(PROFILES.length, 20)
  assert.equal(new Set(PROFILES.map(p => p.id)).size, 20)
  assert.equal(PROFILES.filter(p => p.holdout).length, 5)
  for (const { id, input: i } of PROFILES) {
    const recommended = recommend(i.goal, i.days, false, i.size === 'lower').type
    assert.equal(i.type, recommended, id)
    if (i.age === '65_plus') assert.equal(i.level, 1, id)
    assert.ok(readPlan(JSON.stringify(goodAnswer(i)), i).ok, id)
  }
})
