import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getExercise } from '../lib/exercises/library.ts'
import type { Level, StressArea } from '../lib/exercises/types.ts'
import { DAYS, GOALS, levelFrom, parseAnswers, PLACES } from '../lib/plans/answers.ts'
import { askedSlots, parsePicks } from '../lib/plans/ai.ts'
import { createDraft, parseSave } from '../lib/plans/draft.ts'
import {
  buildOptions,
  buildPlan,
  PLAN_TYPES,
  recommend,
  sessionMinutes,
  STRENGTH_KEYS,
  STRENGTH_SLOTS,
  type Picks,
} from '../lib/plans/engine.ts'
import { allowedExercises, checkPlan, type PlanContext } from '../lib/safety/plan-rules.ts'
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

// ─── AI choices ──────────────────────────────────────────────

const templatePicks = (ctx: PlanContext): Picks => {
  const allowed = allowedExercises(ctx)
  return Object.fromEntries(STRENGTH_KEYS.map(key => {
    const used = new Set<string>()
    return [key, Object.fromEntries(STRENGTH_SLOTS[key].map(slot => {
      const e = allowed.find(x => (slot.patterns as string[]).includes(x.pattern) && !used.has(x.id))!
      used.add(e.id)
      return [slot.key, e.id]
    }))]
  })) as Picks
}

test('valid AI choices are used', () => {
  const ctx = context()
  const picks = parsePicks(JSON.stringify(templatePicks(ctx)), ctx)
  assert.ok(picks)
  assert.ok(buildOptions('fit', ctx, picks)!.options.every(o => o.source === 'ai'))
})

test('any bad AI choice throws the whole answer away', () => {
  const ctx = context()
  const good = templatePicks(ctx)
  const bad = (change: (p: Picks) => void) => {
    const copy = structuredClone(good)
    change(copy)
    return parsePicks(JSON.stringify(copy), ctx)
  }
  assert.equal(parsePicks('not json', ctx), null)
  assert.equal(parsePicks('{}', ctx), null)
  assert.equal(bad(p => { p.fullA.push = 'barbell-bench-press' }), null) // invented
  assert.equal(bad(p => { p.fullA.push = 'push-up' }), null) // too hard for level 2
  assert.equal(bad(p => { p.fullA.push = 'leg-press' }), null) // wrong slot
  assert.equal(bad(p => { p.fullB.legs = 'calf-raise'; p.fullB.hips = 'calf-raise' }), null) // twice
})

test('the AI is only asked when each slot has something to choose from', () => {
  assert.ok(askedSlots(context()))
  assert.equal(askedSlots(context({ place: 'home_dumbbells', level: 1 })), null)
})

test('the AI never runs for anyone with health limits, and never sees health answers', async () => {
  const calls: unknown[] = []
  const pick = async (input: unknown) => { calls.push(input); return null }
  await createDraft(parseAnswers(request({}, { flags: ['high_blood_pressure'], noneApply: false }))!, pick)
  assert.equal(calls.length, 0)
  await createDraft(parseAnswers(request({}, { flags: ['diabetes'], noneApply: false }))!, pick)
  assert.equal(calls.length, 0)
  await createDraft(parseAnswers(request())!, pick)
  assert.deepEqual(calls, [{ goal: 'muscle', days: 3, place: 'large_gym', level: 2 }])
})

test('an AI failure still gives a plan', async () => {
  const result = await createDraft(parseAnswers(request())!, async () => { throw new Error('timeout') })
  assert.ok(result.outcome === 'ok' && result.draft.options.every(o => o.source === 'template'))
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
  assert.ok(parsed.routines.length >= 2 && parsed.routines.every(r => r.exercises.length >= 3))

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

test('the AI never runs when age, height or weight change the plan', async () => {
  let calls = 0
  const pick = async () => { calls++; return null }
  for (const b of [body(70), body(30, 170, 100), body(30, 175, 50)]) await createDraft(parseAnswers(request(b))!, pick)
  assert.equal(calls, 0)
})
