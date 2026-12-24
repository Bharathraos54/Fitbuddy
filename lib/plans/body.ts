import type { Level } from '../exercises/types.ts'
import type { Goal } from './answers.ts'

// How age, height and weight shape a plan; see docs/safety-rules.md. These rules hold
// whoever writes the plan.
// They do not set starting weights: what someone can do is a better guide than their size.

/** Height and weight are optional, but only useful together. */
export type Body = { age: number; heightCm: number | null; weightKg: number | null }

export const BODY_RANGES = {
  age: { min: 13, max: 100 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 300 },
} as const
export const ADULT_AGE = 18

const inRange = (v: unknown, { min, max }: { min: number; max: number }): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

/** Null when a value is missing or outside any believable range. */
export function parseBody(v: unknown): Body | null {
  if (typeof v !== 'object' || v === null) return null
  const { age, heightCm, weightKg } = v as Record<string, unknown>
  if (!inRange(age, BODY_RANGES.age) || !Number.isInteger(age)) return null
  if (heightCm === null && weightKg === null) return { age, heightCm, weightKg }
  if (!inRange(heightCm, BODY_RANGES.heightCm) || !inRange(weightKg, BODY_RANGES.weightKg)) return null
  return { age, heightCm, weightKg }
}

export type BodyEffects = {
  /** 65 and over: first-timer exercises only, whatever the ability check says. */
  older: boolean
  /** Prefer machines, seated and floor exercises, where people hold up less of their own weight. */
  supported: boolean
  /** No fat-loss plan. */
  underweight: boolean
}

const OLDER_AGE = 65
const UNDERWEIGHT_BMI = 18.5
/** NHS threshold for people of Asian, Black and Middle Eastern backgrounds. Used for all: it only makes plans easier. */
const SUPPORTED_BMI = 27.5

export function bodyEffects({ age, heightCm, weightKg }: Body): BodyEffects {
  const bmi = heightCm && weightKg ? weightKg / (heightCm / 100) ** 2 : null
  return {
    older: age >= OLDER_AGE,
    supported: bmi !== null && bmi >= SUPPORTED_BMI,
    underweight: bmi !== null && bmi < UNDERWEIGHT_BMI,
  }
}

/** All the AI is ever told about someone's age and size. Never the numbers. */
export type AgeBand = 'under_65' | '65_plus'
export type SizeBand = 'lower' | 'middle' | 'higher' | 'not_given'

export function bodyBands({ heightCm, weightKg }: Body, effects: BodyEffects): { age: AgeBand; size: SizeBand } {
  const given = heightCm !== null && weightKg !== null
  return {
    age: effects.older ? '65_plus' : 'under_65',
    size: !given ? 'not_given' : effects.underweight ? 'lower' : effects.supported ? 'higher' : 'middle',
  }
}

export const capLevel = (level: Level, effects: BodyEffects): Level => (effects.older ? 1 : level)

export function bodyMessages(effects: BodyEffects, goal: Goal): string[] {
  return [
    ...(effects.older
      ? ['Because you are 65 or over, we start you on first-timer exercises. Speak to a GP first if you have not exercised for some time.']
      : []),
    ...(effects.supported
      ? ['Where we can, we chose exercises that support your body, so you can build strength comfortably.']
      : []),
    ...(effects.underweight
      ? [
          `Your weight is low for your height. ${goal === 'fat' ? 'We don’t suggest losing fat right now, so this plan builds strength instead. ' : ''}See a GP if you have lost weight without trying, or if you are worried about your weight or eating.`,
        ]
      : []),
  ]
}
