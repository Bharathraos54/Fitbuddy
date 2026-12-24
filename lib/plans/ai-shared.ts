import type { Exercise, Level, Pattern, Place } from '../exercises/types.ts'
import type { Plan, PlanContext, Problem } from '../safety/plan-rules.ts'
import type { Days, Goal } from './answers.ts'
import type { AgeBand, SizeBand } from './body.ts'
import { OWN_WEIGHT, sizeOrder, type PlanType } from './engine.ts'

// Shared by both sets of AI instructions: beginners (ai.ts) and experienced (ai-split.ts).

/** Everything the AI is told about a person. Never add health, identity or exact body data here. */
export type PlanInput = {
  goal: Goal
  days: Days
  place: Place
  level: Level
  /** What our own rules recommend. For experienced people the AI may choose another split. */
  type: PlanType
  age: AgeBand
  size: SizeBand
  /** Has trained on and off for months. */
  experienced?: true
}
export type Written = { type: PlanType; plan: Plan }
export type WritePlan = (input: PlanInput) => Promise<Written | null>

const NO_LIMITS = { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false }
/** Safe to assume no limits: createDraft never asks the AI about anyone who has them. */
export const contextOf = ({ place, level, days, experienced }: PlanInput): PlanContext => ({
  place, level, daysPerWeek: days, restrictions: NO_LIMITS, ...(experienced && { experienced }),
})

export const GOAL_TEXT: Record<Goal, string> = {
  muscle: 'build muscle',
  fat: 'lose fat while keeping strength',
  fit: 'get generally fit and strong',
}
export const PLACE_TEXT: Record<Place, string> = {
  large_gym: 'large gym',
  small_gym: 'small gym',
  home_dumbbells: 'home, with dumbbells',
}
export const AGE_TEXT: Record<AgeBand, string> = {
  under_65: 'under 65',
  '65_plus': '65 or over, so their list has first-timer exercises only',
}
export const SIZE_TEXT: Record<SizeBand, string> = {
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

export const strictObject = (properties: Record<string, object>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

export type ReadPlan = ({ ok: true } & Written) | { ok: false; problems: string[] }

/** The same mistake repeats every week, so say it once, by session and exercise. */
export function explain(problems: Problem[], plan: Plan): string[] {
  return [...new Set(problems.map(({ path, message }) => {
    const [w, s, i] = [...path.matchAll(/\[(\d+)\]/g)].map(m => Number(m[1]))
    const session = plan.weeks[w]?.sessions[s]
    const id = session?.exercises[i]?.exerciseId
    return `${[session?.name ?? 'Whole week', id].filter(Boolean).join(', ')}: ${message}.`
  }))]
}

/** The exercises that suit this person, by body part. */
export const listExercises = (allowed: Exercise[]): string =>
  GROUPS.flatMap(([name, patterns]) => {
    const inGroup = allowed.filter(e => patterns.includes(e.pattern))
    return inGroup.length ? [`${name}\n${inGroup.map(describe).join('\n')}`] : []
  }).join('\n\n')
