import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXPERIENCED_PROFILES } from '../evals/beginner-plans/profiles.ts'
import { EXERCISES, getExercise } from '../lib/exercises/library.ts'
import { REASON_KEYS, REASONS } from '../lib/exercises/reasons.ts'
import { aiTask, writePlan } from '../lib/plans/ai.ts'
import { contextOf, type PlanInput } from '../lib/plans/ai-shared.ts'
import { personOf, readSplit, SPLIT_SYSTEM_PROMPT, splitUserPrompt } from '../lib/plans/ai-split.ts'
import { DAYS, GOALS, parseAnswers, PLACES, SEXES, type Days } from '../lib/plans/answers.ts'
import { createDraft, parseSave, type Draft } from '../lib/plans/draft.ts'
import { isSplit, SPLIT_TYPES, type SplitType } from '../lib/plans/engine.ts'
import { buildSplitPlan, checkSplit, FOCUS, muscleOf, recommendSplit, SPLIT_WEEKS, splitsFor } from '../lib/plans/splits.ts'
import { startGroup, startWeight, type StartGroup } from '../lib/plans/weights.ts'
import { checkPlan, maxStartKg, type Plan } from '../lib/safety/plan-rules.ts'
import { workoutItems } from '../lib/workouts/session.ts'

const request = (over: object = {}, health: object = {}) => ({
  goal: 'muscle', experience: 'some', sex: 'female', days: 3, place: 'large_gym',
  body: { age: 30, heightCm: 170, weightKg: 65 },
  ability: { pushUps: 1, squats: 1, plank: 1 },
  health: { consent: true, flags: [], noneApply: true, ...health },
  ...over,
})
const strong = { pushUps: 3, squats: 3, plank: 3 }
const draftFor = async (over: object = {}, health: object = {}, write?: Parameters<typeof createDraft>[1]): Promise<Draft> => {
  const result = await createDraft(parseAnswers(request(over, health))!, write)
  return result.outcome === 'ok' ? result.draft : assert.fail(result.outcome)
}
const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  goal: 'muscle', days: 3, place: 'large_gym', level: 2, type: 'push_pull_legs', age: 'under_65', size: 'middle', experienced: true, ...over,
})
const kgOf = (plan: Plan, id: string) => plan.weeks.flatMap(w => w.sessions).flatMap(s => s.exercises).find(x => x.exerciseId === id)?.startKg

// ─── Who gets a split ────────────────────────────────────────

test('every experienced person gets safe splits that can be saved, whatever their goal, days, place, strength, size and sex', async () => {
  let checked = 0
  for (const goal of GOALS) for (const days of DAYS) for (const place of PLACES) for (const sex of SEXES)
    for (const ability of [{ pushUps: 1, squats: 1, plank: 1 }, strong]) for (const weightKg of [50, 65, 100]) {
      const draft = await draftFor({ goal, days, place, sex, ability, body: { age: 30, heightCm: 170, weightKg } })
      const label = [goal, days, place, sex, weightKg].join(' ')
      assert.ok(draft.options.length >= 1 && draft.options.every(o => isSplit(o.type)), label)
      assert.equal(new Set(draft.options.map(o => o.type)).size, draft.options.length)
      for (const o of draft.options) {
        const saved = parseSave({ draft, type: o.type })
        assert.ok(saved, `${label} ${o.type}`)
        assert.equal(saved.gender, sex === 'not_said' ? null : sex)
        checked++
      }
    }
  assert.ok(checked > 800)
})

test('all splits can be built, except none is forced where the exercises run out', () => {
  const missing: string[] = []
  for (const place of PLACES) for (const level of [2, 3] as const) for (const days of DAYS) for (const type of splitsFor(days))
    for (const size of ['middle', 'higher'] as const) for (const goal of ['muscle', 'fat'] as const) {
      const i = input({ place, level, days, size, goal })
      if (!buildSplitPlan(type, contextOf(i), personOf(i))) missing.push(`${place} ${days} ${type} ${goal}`)
    }
  // One upper-body day a week with one back exercise, and cardio taking a place.
  assert.deepEqual([...new Set(missing)], ['home_dumbbells 2 upper_lower fat'])
})

test('beginners, over 65s, people with health limits and people at the starting level never get a split', async () => {
  const none = async (over: object, health: object = {}) => {
    const draft = await draftFor(over, health)
    assert.ok(draft.options.every(o => !isSplit(o.type)))
    for (const type of SPLIT_TYPES) assert.equal(parseSave({ draft, type }), null)
    return draft
  }
  await none({ experience: 'new', ability: strong })
  await none({ ability: strong, body: { age: 65, heightCm: 170, weightKg: 65 } })
  await none({ ability: strong }, { flags: ['injury_or_pain'], injuryAreas: ['knee'], noneApply: false })
  const basic = await none({ ability: { pushUps: 0, squats: 3, plank: 3 } })
  assert.match(basic.messages.join(' '), /trained before/)
})

test('a split cannot be saved by changing the draft', async () => {
  const draft = await draftFor()
  const type = draft.options[0].type
  assert.ok(parseSave({ draft, type }))
  assert.equal(parseSave({ draft: { ...draft, experience: 'new' }, type }), null)
  assert.equal(parseSave({ draft: { ...draft, level: 1 }, type }), null)
  assert.equal(parseSave({ draft: { ...draft, sex: 'other' }, type }), null)
  const heavy = structuredClone(draft)
  heavy.options[0].plan.weeks[0].sessions[0].exercises[0].startKg = 500
  assert.equal(parseSave({ draft: heavy, type }), null)
})

test('beginners still never get a fourth set', async () => {
  const draft = await draftFor({ experience: 'new' })
  draft.options[0].plan.weeks[2].sessions[0].exercises[0].sets = 4
  assert.equal(parseSave({ draft, type: draft.options[0].type }), null)
})

test('experience and sex are read strictly', () => {
  assert.equal(parseAnswers(request({ experience: undefined })), null)
  assert.equal(parseAnswers(request({ experience: 'expert' })), null)
  assert.equal(parseAnswers(request({ sex: 'robot' })), null)
  assert.equal(parseAnswers(request({ sex: undefined }))?.sex, 'not_said')
})

// ─── The four weeks ──────────────────────────────────────────

test('the weeks build up: lighter, then full, then one more set of two big exercises', () => {
  for (const days of DAYS) for (const type of splitsFor(days)) {
    const i = input({ days })
    const plan = buildSplitPlan(type, contextOf(i), personOf(i))!
    assert.deepEqual(plan.weeks[2], plan.weeks[3])
    plan.weeks[1].sessions.forEach((s, n) => {
      const setsIn = (w: number) => plan.weeks[w].sessions[n].exercises.map(x => x.sets)
      assert.ok(setsIn(0).every(x => x <= 2))
      const added = setsIn(2).map((x, k) => x - setsIn(1)[k])
      assert.ok(added.every(x => x === 0 || x === 1) && added.filter(Boolean).length <= 2 && added[0] === 1, `${type} ${s.name}`)
      assert.ok(setsIn(2).every(x => x <= 4))
    })
  }
})

test('back-to-back days never share a main muscle', () => {
  for (const [type, week] of Object.entries(SPLIT_WEEKS[4])) {
    const [a, b] = week.slice(-2).map(f => FOCUS[f].needs.flat())
    assert.ok(!a.some(m => b.includes(m)), type)
  }
})

// ─── Starting weights ────────────────────────────────────────

test('starting weights match the agreed table', () => {
  const groups: StartGroup[] = ['light', 'new_man', 'experienced', 'experienced_man']
  const table: Record<string, number[]> = {
    'leg-press': [20, 30, 30, 45],
    'machine-chest-press': [10, 20, 15, 30],
    'lat-pulldown': [15, 25, 20, 35],
    'dumbbell-bench-press': [4, 8, 6, 12],
  }
  for (const [id, kg] of Object.entries(table)) assert.deepEqual(groups.map(g => startWeight(getExercise(id)!, g)), kg, id)
})

test('every starting weight is safe, on a real step, and never lower for the stronger group', () => {
  for (const e of EXERCISES) {
    const [light, man, some, someMan] = (['light', 'new_man', 'experienced', 'experienced_man'] as const).map(g => startWeight(e, g))
    if (e.load.kind !== 'weight') { assert.deepEqual([light, man, some, someMan], [0, 0, 0, 0]); continue }
    assert.equal(light, e.load.startKg)
    for (const kg of [light, man, some, someMan]) {
      assert.ok(kg <= maxStartKg(e, false), e.id)
      assert.equal(kg % e.load.stepKg, 0, `${e.id} ${kg}`)
    }
    assert.ok(light <= man && light <= some && man <= someMan && some <= someMan, e.id)
  }
})

test('anyone we are unsure about gets the lighter start', () => {
  const g = (over: object) => startGroup({ sex: 'male', experienced: false, level: 2, gentle: false, ...over })
  assert.equal(g({}), 'new_man')
  assert.equal(g({ experienced: true }), 'experienced_man')
  assert.equal(g({ sex: 'female' }), 'light')
  assert.equal(g({ sex: 'not_said' }), 'light')
  assert.equal(g({ sex: 'not_said', experienced: true }), g({ sex: 'female', experienced: true }))
  assert.equal(g({ level: 1 }), 'light')
  assert.equal(g({ gentle: true }), 'light')
})

test('sex changes the weights and nothing else', async () => {
  for (const experience of ['new', 'some']) for (const goal of GOALS) for (const place of PLACES) {
    const [woman, man, unsaid] = await Promise.all(SEXES.map(sex => draftFor({ experience, goal, place, sex })))
    const withoutKg = (d: Draft) => JSON.stringify({ reason: d.reason, options: d.options }, (k, v) => (k === 'startKg' ? undefined : v))
    assert.equal(withoutKg(woman), withoutKg(man))
    assert.deepEqual(woman.options, unsaid.options)
    assert.notDeepEqual(woman.options, man.options)
  }
  const [woman, man] = [await draftFor(), await draftFor({ sex: 'male' })]
  assert.deepEqual([kgOf(woman.options[0].plan, 'leg-press'), kgOf(man.options[0].plan, 'leg-press')], [30, 45])
})

test('health limits keep the lightest start for everyone, and swaps follow the same table', async () => {
  const limits = { flags: ['injury_or_pain'], injuryAreas: ['knee'], noneApply: false }
  assert.deepEqual((await draftFor({ sex: 'male' }, limits)).options, (await draftFor({ sex: 'female' }, limits)).options)

  const i = input()
  const plan = buildSplitPlan('push_pull_legs', contextOf(i), personOf(i))!
  const swapped = (start: StartGroup) =>
    workoutItems(plan.weeks[2].sessions[0], { week: 3, position: 1 }, 'push_pull_legs', { 'dumbbell-bench-press': 'dumbbell-floor-press' }, { ...contextOf(i), start })
      .find(x => x.plannedId === 'dumbbell-bench-press')!.item
  assert.deepEqual([swapped('experienced').startKg, swapped('experienced_man').startKg, swapped('experienced').sets], [6, 12, 4])
})

// ─── The AI's answer ─────────────────────────────────────────

type Item = { exerciseId: string; sets: number; min: number; max: number; reason: string }
type Answer = { split: string; sessions: { focus: string; exercises: Item[] }[] }
const reasonFor = (id: string) => REASON_KEYS.find(k => k !== 'first_timer' && REASONS[k].fits(getExercise(id)!))!
const item = (id: string, sets = 3): Item => ({ exerciseId: id, sets, ...getExercise(id)!.target, reason: reasonFor(id) })

function goodAnswer(i: PlanInput, type = i.type as SplitType): Answer {
  const plan = buildSplitPlan(type, contextOf(i), personOf(i))!
  return {
    split: type,
    sessions: SPLIT_WEEKS[i.days as Days][type]!.map((focus, n) => ({
      focus, exercises: plan.weeks[1].sessions[n].exercises.map(x => ({ ...item(x.exerciseId, x.sets), ...x.target })),
    })),
  }
}
const problemsWith = (change: (a: Answer) => void, i = input()) => {
  const a = goodAnswer(i)
  change(a)
  const read = readSplit(JSON.stringify(a), i)
  return read.ok ? '' : read.problems.join('\n')
}

test('every exercise has a reason that suits someone experienced', () => {
  for (const e of EXERCISES) assert.ok(reasonFor(e.id), e.id)
})

test('a good answer is accepted for every split, and the sessions may come in any order', () => {
  for (const days of DAYS) for (const type of splitsFor(days)) for (const goal of GOALS) {
    const i = input({ days, goal })
    const a = goodAnswer(i, type)
    a.sessions.reverse()
    const read = readSplit(JSON.stringify(a), i)
    assert.ok(read.ok, `${days} ${type} ${goal} ${read.ok || read.problems.join(' ')}`)
    assert.equal(read.type, type)
    assert.deepEqual(read.plan.weeks[0].sessions.map(s => s.name), SPLIT_WEEKS[days][type]!.map(f => FOCUS[f].name))
  }
})

test('poor or unsafe answers are caught, and the problem is named', () => {
  const push = (a: Answer) => a.sessions[0].exercises
  const caught = (change: (a: Answer) => void, expected: RegExp, i = input()) => assert.match(problemsWith(change, i), expected)
  assert.equal(problemsWith(() => {}), '')
  caught(a => { a.split = 'bro_split' }, /not one of ours/)
  caught(a => { a.split = 'full_split' }, /Full body A: missing/)
  caught(a => { a.sessions.pop() }, /exactly these sessions|Legs: missing/)
  caught(a => { push(a)[0].exerciseId = 'barbell-bench-press' }, /not on the list/)
  caught(a => { push(a)[0] = item('push-up') }, /Push-up is not suitable/)
  caught(a => { push(a)[0] = item('wall-push-up') }, /too easy/)
  caught(a => { push(a)[0] = item('leg-press') }, /not part of this session/)
  caught(a => { push(a)[0].sets = 4 }, /write 2 or 3 sets/)
  caught(a => { push(a)[0].max = 30 }, /Target must be within/)
  caught(a => { push(a)[0].reason = 'first_timer' }, /needs a reason from the list/)
  caught(a => { push(a)[0].reason = 'pulling' }, /reason is not true/)
  caught(a => { push(a).reverse() }, /Order must be/)
  caught(a => { a.sessions[0].exercises = push(a).filter(x => muscleOf(getExercise(x.exerciseId)!) !== 'triceps') }, /Needs an exercise for triceps/)
  caught(a => { push(a).push({ ...item('stationary-bike', 1) }) }, /not asked for cardio/)
  caught(a => { push(a).length = 3 }, /4 to 6 exercises/)
  const fat = input({ goal: 'fat' })
  caught(a => { for (const s of a.sessions) s.exercises = s.exercises.filter(x => getExercise(x.exerciseId)!.pattern !== 'cardio') }, /Needs cardio at the end/, fat)
  assert.equal(readSplit('null', input()).ok, false)
  assert.equal(readSplit('nope', input()).ok, false)
})

test('too much or too little work in a week is refused', () => {
  const i = input()
  const ctx = contextOf(i)
  const plan = buildSplitPlan('push_pull_legs', ctx, personOf(i))!
  const pull = structuredClone(plan)
  pull.weeks[1].sessions[1].exercises.forEach(x => { x.sets = 1 })
  assert.match(checkSplit(pull, ctx, 'push_pull_legs', personOf(i)).map(p => p.message).join(), /sets a week for pull. It needs at least 6/)
  const legs = structuredClone(plan)
  legs.weeks[3].sessions[0].exercises.forEach(x => { x.exerciseId = 'dumbbell-bench-press'; x.sets = 4 })
  assert.match(checkSplit(legs, ctx, 'push_pull_legs', personOf(i)).map(p => p.message).join(), /20 sets a week for chest/)
})

test('the AI may pick another split; its plan comes first, and bad ones are dropped', async () => {
  const i = input()
  const good = readSplit(JSON.stringify(goodAnswer(i, 'upper_lower')), i)
  assert.ok(good.ok)
  const draft = await draftFor({}, {}, async () => good)
  assert.deepEqual(draft.options.map(o => [o.type, o.source])[0], ['upper_lower', 'ai'])
  assert.equal(draft.options.filter(o => o.source === 'ai').length, 1)
  assert.equal(draft.options.length, 4)
  assert.match(draft.reason, /upper-body day/)
  assert.equal(kgOf(draft.options[0].plan, 'leg-press'), 30) // our weights, not the AI's
  assert.ok(parseSave({ draft, type: 'upper_lower' }))

  const bad = structuredClone(good)
  bad.plan.weeks[1].sessions[0].exercises[0].sets = 9
  // Safe, but the sessions belong to another split.
  const mislabelled = { type: 'full_split' as const, plan: good.plan }
  for (const write of [async () => bad, async () => mislabelled, async () => null, async () => { throw new Error('timeout') }]) {
    const fallback = await draftFor({}, {}, write)
    assert.equal(fallback.options[0].type, recommendSplit('muscle', 3))
    assert.ok(fallback.options.every(o => o.source === 'template'))
  }
})

test('one retry with the exact problems, using the split instructions', async () => {
  const i = input()
  const broken = goodAnswer(i)
  broken.sessions[0].exercises[0].sets = 5
  const answers = [JSON.stringify(broken), JSON.stringify(goodAnswer(i))]
  const asked: (string | undefined)[] = []
  const written = await writePlan(i, async retry => { asked.push(retry); return answers[asked.length - 1] })
  assert.equal(written?.type, 'push_pull_legs')
  assert.match(asked[1]!, /Push, dumbbell-bench-press: write 2 or 3 sets/)
  assert.equal(aiTask(i).system, SPLIT_SYSTEM_PROMPT)
})

test('the AI is never told sex, exact body numbers or health, and is not asked about anyone with a health answer', async () => {
  const calls: PlanInput[] = []
  const write = async (i: PlanInput) => { calls.push(i); return null }
  await draftFor({ body: { age: 43, heightCm: 163, weightKg: 97.5 } }, {}, write)
  await draftFor({}, { flags: ['diabetes'], noneApply: false }, write)
  assert.equal(calls.length, 1)
  assert.deepEqual(Object.keys(calls[0]).sort(), ['age', 'days', 'experienced', 'goal', 'level', 'place', 'size', 'type'])
  const text = SPLIT_SYSTEM_PROMPT + splitUserPrompt(calls[0])
  for (const secret of ['female', 'woman', 'gender', 'sex', '43', '163', '97.5', 'BMI', 'undefined']) assert.ok(!text.includes(secret), secret)
  assert.deepEqual(aiTask(calls[0]).schema, aiTask(input({ days: 4 })).schema)
})

test('nobody underweight gets fat-loss cardio, whatever they ask for', async () => {
  const draft = await draftFor({ goal: 'fat', body: { age: 25, heightCm: 175, weightKg: 50 } })
  const all = draft.options.flatMap(o => o.plan.weeks.flatMap(w => w.sessions.flatMap(s => s.exercises)))
  assert.ok(all.every(x => getExercise(x.exerciseId)!.pattern !== 'cardio'))
})

test('experienced eval profiles are people the app could really ask about', () => {
  assert.equal(new Set(EXPERIENCED_PROFILES.map(p => p.id)).size, EXPERIENCED_PROFILES.length)
  for (const { id, input: i } of EXPERIENCED_PROFILES) {
    assert.equal(i.type, recommendSplit(i.goal, i.days), id)
    assert.ok(checkPlan(buildSplitPlan(i.type as SplitType, contextOf(i), personOf(i)), contextOf(i)).ok, id)
  }
})
