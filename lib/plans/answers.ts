import type { Level, Place } from '../exercises/types.ts'
import { ADULT_AGE, parseBody, type Body } from './body.ts'
import {
  HEALTH_FLAGS,
  INJURY_AREAS,
  type HealthFlag,
  type InjuryArea,
  type ScreeningAnswers,
} from '../safety/screening.ts'

// What onboarding asks, and strict parsing of it. Anything unexpected is rejected.

export const GOALS = ['muscle', 'fat', 'fit'] as const
export type Goal = (typeof GOALS)[number]
export const DAYS = [2, 3, 4] as const
export type Days = (typeof DAYS)[number]
export const PLACES: Place[] = ['large_gym', 'small_gym', 'home_dumbbells']

/** Each answer is a band, from 0 (lowest) to 3 (highest). */
export type Band = 0 | 1 | 2 | 3
export type Ability = { pushUps: Band; squats: Band; plank: Band }

export const ABILITY_BANDS: Record<keyof Ability, [string, string, string, string]> = {
  pushUps: ['0', '1–5', '6–10', '10+'],
  squats: ['0–5', '6–15', '16–30', '30+'],
  plank: ['0–10 s', '10–30 s', '30–60 s', '60 s+'],
}

/** "some": a few months to a year, on and off, and knows the main exercises. */
export const EXPERIENCES = ['new', 'some'] as const
export type Experience = (typeof EXPERIENCES)[number]
/** Only used for starting weights. See weights.ts. */
export const SEXES = ['female', 'male', 'not_said'] as const
export type Sex = (typeof SEXES)[number]

export type OnboardingAnswers = {
  goal: Goal
  experience: Experience
  sex: Sex
  ability: Ability
  days: Days
  place: Place
  body: Body
  /** Health data. Used once to work out the limits, then discarded. Never sent to the AI. */
  health: ScreeningAnswers
}

/** The weakest answer decides, so nobody starts above what they can do. */
export function levelFrom({ pushUps, squats, plank }: Ability): Level {
  if (Math.min(pushUps, squats, plank) === 0) return 1
  if (pushUps === 3 && squats >= 2 && plank >= 2) return 3
  return 2
}

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
export const oneOf = <T>(list: readonly T[], v: unknown): v is T => list.includes(v as T)

const isBand = (v: unknown): v is Band => oneOf([0, 1, 2, 3], v)

export function parseAnswers(input: unknown): OnboardingAnswers | null {
  if (!isObject(input) || !isObject(input.ability) || !isObject(input.health)) return null
  const { goal, days, place, ability, health, experience, sex = 'not_said' } = input
  const { pushUps, squats, plank } = ability
  if (!oneOf(GOALS, goal) || !oneOf(DAYS, days) || !oneOf(PLACES, place)) return null
  if (!oneOf(EXPERIENCES, experience) || !oneOf(SEXES, sex)) return null
  if (!isBand(pushUps) || !isBand(squats) || !isBand(plank)) return null

  const body = parseBody(input.body)
  if (!body) return null

  // Without consent we do not look at health answers at all.
  if (health.consent !== true) return null
  const flags = health.flags
  const injuryAreas = health.injuryAreas ?? []
  if (!Array.isArray(flags) || !flags.every((f): f is HealthFlag => oneOf(HEALTH_FLAGS, f))) return null
  if (!Array.isArray(injuryAreas) || !injuryAreas.every((a): a is InjuryArea => oneOf(INJURY_AREAS, a))) {
    return null
  }

  return {
    goal,
    experience,
    sex,
    days,
    place,
    body,
    ability: { pushUps, squats, plank },
    health: {
      isAdult: body.age >= ADULT_AGE,
      flags,
      noneApply: health.noneApply === true,
      injuryAreas,
      clearedByProfessional: health.clearedByProfessional === true,
    },
  }
}
