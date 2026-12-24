import { EXERCISES, getExercise } from '../exercises/library.ts'
import { REASON_KEYS, REASONS, type ReasonKey } from '../exercises/reasons.ts'
import type { Exercise, Level, Pattern, Place } from '../exercises/types.ts'
import { allowedExercises, checkPlan, LIMITS, type Plan, type PlanContext, type Problem } from '../safety/plan-rules.ts'
import { isObject, type Days, type Goal } from './answers.ts'
import type { AgeBand, SizeBand } from './body.ts'
import { LIGHT_WEEK_SETS, OWN_WEIGHT, prescribe, repeatSessions, schedule, sizeOrder, type PlanType, type SessionKey } from './engine.ts'
import { cardioChoices, checkQuality, FIRST_TIMER_MAIN_SETS, MAX_EXERCISES, MIN_CARDIO_MINUTES, QUALITY } from './quality.ts'

// What we ask the AI, and how we check its answer. It designs the sessions of one plan:
// which exercises, in what order, how many sets and reps, and an approved reason for each.
// It never writes text for people to read, and never sets a weight.

/** Everything the AI is told about a person. Never add health, identity or exact body data here. */
export type PlanInput = {
  goal: Goal
  days: Days
  place: Place
  level: Level
  type: PlanType
  age: AgeBand
  size: SizeBand
}
export type WritePlan = (input: PlanInput) => Promise<Plan | null>

const NO_LIMITS = { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false }
/** Safe to assume no limits: createDraft never asks the AI about anyone who has them. */
const contextOf = ({ place, level, days }: PlanInput): PlanContext => ({
  place, level, daysPerWeek: days, restrictions: NO_LIMITS,
})

// ─── The question ────────────────────────────────────────────

const { sets } = LIMITS
const { minutes, weeklySets } = QUALITY

export const SYSTEM_PROMPT = `You design gym sessions for beginners who train without a coach. Many feel nervous and don't know what to do. A good plan is one they can follow alone, feel confident doing, and want to repeat next week.

You get one person's details and the exercises that suit them. Write each session you are asked for: the exercises in order, the sets and rep range for each, and the reason you chose it. Our app adds form tips, starting weights and the calendar.

## How to choose, most important first

1. Confidence. Prefer exercises that are easy to set up and learn alone. Avoid awkward set-ups, such as balancing a dumbbell on the hips with the back on a bench, when a simpler exercise does the same job. At home, avoid the reverse lunge unless they are strong for a beginner: it needs balance, and nobody is there to help. In a gym, prefer machines that guide the movement. Someone who can already do the basics can have one or two free-weight exercises as well.
2. Room to progress. Prefer exercises where weight can be added in small steps.
3. Balance. Build each strength session around main leg, push and pull exercises. Between Strength A and Strength B, vary the leg, push and pull exercises, so that the week covers the front and back of the thighs, the glutes, chest, shoulders and back.
4. Goal. Use it to decide between close options. To build muscle, favour room to progress. To lose fat, favour exercises that use several large muscles at once. For general fitness, favour a mix of equipment.

Keep the number of different machines and set-ups low enough that a busy gym is not a problem.

## Rules every plan must pass

Code checks these and rejects a plan that breaks any of them.

- Use only exercises from the person's list, by id. The list is already filtered for their ability, equipment and age.
- Use an exercise at most once in a session.
- Strength exercises: ${sets.min} to ${sets.max} sets. More is not needed to progress as a beginner and makes soreness more likely. Week 1 is cut to ${LIGHT_WEEK_SETS} sets automatically, so write the sets for weeks 2 to 4.
- At most ${MAX_EXERCISES} exercises a session, so there is less to learn and more practice of each movement.
- First-timers: ${FIRST_TIMER_MAIN_SETS} sets of every main exercise. Smaller exercises and core can have 2.
- Everyone else: ${sets.max} sets of the main exercises, and 2 to ${sets.max} of the rest.
- Cardio exercises: 1 set, in minutes.
- Keep the rep, second or minute range inside the range shown for that exercise.
- Every strength session needs a main leg exercise, a push and a pull, when the list has them. Calf raises, side leg lifts and hip abduction do not count as main leg exercises.
- Order: bigger exercises first while the person is fresh, then smaller ones, then core. In a cardio session, cardio comes first.
- Weekly sets, counting every visit: at most ${weeklySets.legs} for legs, ${weeklySets.push} for push, ${weeklySets.pull} for pull, ${weeklySets.core} for core and ${weeklySets.arms} for arms.
- Pick a reason that is true of that exercise.
- If the person needs supportive exercises, use one marked "holds up own body weight" only when nothing else on the list does its job.

To estimate a session: 5 minutes to warm up, then for each exercise 1 minute to set up plus 2.2 minutes a set (2.7 if it is done on each side). Cardio takes its minutes plus 1.

## Reasons

${REASON_KEYS.map(k => `- ${k}: ${REASONS[k].text}`).join('\n')}`

const GOAL_TEXT: Record<Goal, string> = {
  muscle: 'build muscle',
  fat: 'lose fat while keeping strength',
  fit: 'get generally fit and strong',
}
const LEVEL_TEXT: Record<Level, string> = {
  1: 'first-timer',
  2: 'can do the basics, such as a few knee push-ups',
  3: 'strong for a beginner',
}
const PLACE_TEXT: Record<Place, string> = {
  large_gym: 'large gym',
  small_gym: 'small gym',
  home_dumbbells: 'home, with dumbbells',
}
const TYPE_TEXT: Record<PlanType, string> = {
  full: 'full-body strength',
  cardio: 'strength and cardio',
  short: 'short full-body strength sessions',
}
const AGE_TEXT: Record<AgeBand, string> = {
  under_65: 'under 65',
  '65_plus': '65 or over, so their list has first-timer exercises only',
}
const SIZE_TEXT: Record<SizeBand, string> = {
  lower: 'lower weight for their height, so put building strength first',
  middle: 'nothing to adjust for',
  higher: 'higher weight for their height, so they need supportive exercises: machines, seated or on the floor',
  not_given: 'not given',
}

const GROUPS: [string, Pattern[]][] = [
  ['Legs', ['squat', 'lunge', 'hinge', 'leg_isolation']],
  ['Push', ['push', 'overhead_push']],
  ['Pull', ['pull']],
  ['Arms', ['arms']],
  ['Core', ['core']],
  ['Cardio', ['cardio']],
]

function describe(e: Exercise): string {
  const facts = [
    e.name,
    e.equipment,
    `level ${e.level}`,
    // For cardio, `feel` is how hard to work, not a muscle.
    e.pattern !== 'cardio' && `felt in: ${e.feel.toLowerCase()}`,
    `${e.target.min}-${e.target.max} ${e.measure}${e.perSide ? ' each side' : ''}`,
    e.load.kind === 'weight' && 'weight can be added',
    OWN_WEIGHT.has(e.id) && 'holds up own body weight',
    sizeOrder(e) === 1 && 'smaller exercise',
  ]
  return `- ${e.id}: ${facts.filter(Boolean).join('; ')}`
}

const KEYS = { A: 'strengthA', B: 'strengthB', C: 'cardio' } as const
const LABELS: Record<SessionKey, string> = { A: 'Strength A', B: 'Strength B', C: 'Cardio and core' }
const sessionsFor = ({ type, days }: PlanInput): SessionKey[] => (schedule(type, days).includes('C') ? ['A', 'B', 'C'] : ['A', 'B'])

export function userPrompt(input: PlanInput): string {
  const { type, days } = input
  const kinds = schedule(type, days)
  const cardio = kinds.filter(k => k === 'C').length
  const strength = kinds.length - cardio
  const range = type === 'short' ? '3 to 4' : `4 to ${MAX_EXERCISES}`
  const allowed = allowedExercises(contextOf(input)).filter(e => cardio > 0 || e.pattern !== 'cardio')

  const cardioText = cardioChoices(allowed) > 1 && type !== 'short'
    ? `2 different cardio exercises, ${MIN_CARDIO_MINUTES} to 30 minutes in total, then 1 core exercise`
    : '1 cardio exercise, then 2 core exercises'

  return `<person>
Goal: ${GOAL_TEXT[input.goal]}
Ability: ${LEVEL_TEXT[input.level]}
Trains at: ${PLACE_TEXT[input.place]}
Age: ${AGE_TEXT[input.age]}
Size: ${SIZE_TEXT[input.size]}
</person>

<sessions>
Plan: ${TYPE_TEXT[type]}, ${days} visits a week for ${LIMITS.weeks} weeks
Length: ${minutes.min} to ${minutes.max[type]} minutes a visit
- strengthA and strengthB: ${range} exercises each. ${strength} strength ${strength === 1 ? 'visit' : 'visits'} a week, taking turns, so ${strength === 1 ? 'each is done every other week' : strength === 3 ? 'one of them is done twice in a week' : 'each is done once a week'}.${
    cardio ? `\n- cardio: ${cardioText}. ${cardio === 1 ? 'Once' : 'Twice'} a week.` : ''
  }
</sessions>

<exercises>
${GROUPS.flatMap(([name, patterns]) => {
  const inGroup = allowed.filter(e => patterns.includes(e.pattern))
  return inGroup.length ? [`${name}\n${inGroup.map(describe).join('\n')}`] : []
}).join('\n\n')}
</exercises>`
}

const strictObject = (properties: Record<string, object>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

/**
 * The same for everyone who needs the same sessions. The API stores schemas apart from
 * messages, so a list made for one person must not be in here. checkPlan does that job.
 */
export function planSchema(input: PlanInput) {
  const item = strictObject({
    exerciseId: { type: 'string', enum: EXERCISES.map(e => e.id) },
    sets: { type: 'integer' },
    min: { type: 'integer' },
    max: { type: 'integer' },
    reason: { type: 'string', enum: REASON_KEYS },
  })
  return strictObject(Object.fromEntries(sessionsFor(input).map(k => [KEYS[k], { type: 'array', items: item }])))
}

// ─── The answer ──────────────────────────────────────────────

export type ReadPlan = { ok: true; plan: Plan } | { ok: false; problems: string[] }

type Written = { exercise: Exercise; sets: number; min: number; max: number; reason: ReasonKey }

export function readPlan(text: string, input: PlanInput): ReadPlan {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, problems: ['The answer was not valid JSON.'] }
  }

  const problems: string[] = []
  const written: Partial<Record<SessionKey, Written[]>> = {}
  for (const key of sessionsFor(input)) {
    const items = isObject(raw) ? raw[KEYS[key]] : undefined
    if (!Array.isArray(items)) {
      problems.push(`${LABELS[key]}: missing.`)
      continue
    }
    written[key] = items.flatMap((item: unknown): Written[] => {
      const exercise = isObject(item) && typeof item.exerciseId === 'string' ? getExercise(item.exerciseId) : undefined
      if (!isObject(item) || !exercise) {
        problems.push(`${LABELS[key]}: uses an exercise that is not on the list.`)
        return []
      }
      // Types are claims until checkPlan has seen them.
      return [{ exercise, sets: item.sets as number, min: item.min as number, max: item.max as number, reason: item.reason as ReasonKey }]
    })
    const hasCardio = written[key].some(w => w.exercise.pattern === 'cardio')
    const onlyCardioAndCore = written[key].every(w => w.exercise.pattern === 'cardio' || w.exercise.pattern === 'core')
    if (key === 'C' && !(hasCardio && onlyCardioAndCore)) problems.push(`${LABELS.C}: must have cardio, and only cardio and core.`)
    if (key !== 'C' && hasCardio) problems.push(`${LABELS[key]}: must not include cardio.`)
    if (written[key].some(w => w.reason === undefined)) problems.push(`${LABELS[key]}: every exercise needs a reason.`)
  }
  if (problems.length) return { ok: false, problems: [...new Set(problems)] }

  const ctx = contextOf(input)
  const plan = repeatSessions(input.type, input.days, (key, week) =>
    (written[key] ?? []).map(({ exercise, sets, min, max, reason }) => ({
      // Starting weights stay with our rules.
      startKg: prescribe(exercise, input.type, false, week).startKg,
      exerciseId: exercise.id,
      sets: week === 0 ? Math.min(sets, LIGHT_WEEK_SETS) : sets,
      target: { min, max },
      reason,
    }))
  )
  const checked = checkPlan(plan, ctx)
  if (!checked.ok) return { ok: false, problems: explain(checked.problems, plan) }
  const quality = checkQuality(checked.plan, ctx, input.type, input.size === 'higher')
  return quality.length ? { ok: false, problems: explain(quality, plan) } : { ok: true, plan: checked.plan }
}

/** The same mistake repeats every week, so say it once, by session and exercise. */
function explain(problems: Problem[], plan: Plan): string[] {
  return [...new Set(problems.map(({ path, message }) => {
    const [w, s, i] = [...path.matchAll(/\[(\d+)\]/g)].map(m => Number(m[1]))
    const session = plan.weeks[w]?.sessions[s]
    const id = session?.exercises[i]?.exerciseId
    return `${[session?.name ?? 'Whole week', id].filter(Boolean).join(', ')}: ${message}.`
  }))]
}

/** Asks once, and once more with the exact problems. Null means "use the standard plan". */
export async function writePlan(input: PlanInput, ask: (retry?: string) => Promise<string | null>): Promise<Plan | null> {
  const first = await ask()
  if (first === null) return null
  const read = readPlan(first, input)
  if (read.ok) return read.plan

  const second = await ask(
    `Your plan broke these rules:\n${read.problems.map(p => `- ${p}`).join('\n')}\n\nFix them and write the whole plan again. Check the other rules still hold.`
  )
  const reread = second === null ? null : readPlan(second, input)
  return reread?.ok ? reread.plan : null
}
