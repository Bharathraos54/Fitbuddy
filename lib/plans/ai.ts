import type { Exercise, Level, Place } from '../exercises/types.ts'
import { allowedExercises, type PlanContext } from '../safety/plan-rules.ts'
import { isObject, type Days, type Goal } from './answers.ts'
import { candidates, STRENGTH_KEYS, STRENGTH_SLOTS, type Picks, type StrengthKey } from './engine.ts'

// What we ask the AI, and how we check its answer. The AI picks one library exercise
// per slot and nothing else: no numbers, no advice, no free text.

/** Everything the AI is told about a person. Never add health or identity data here. */
export type PickInput = { goal: Goal; days: Days; place: Place; level: Level }
export type PickExercises = (input: PickInput) => Promise<Picks | null>

type Asked = Record<StrengthKey, Record<string, Exercise[]>>

/** The choices for every slot, or null when a slot has none and only the template can fill the gap. */
export function askedSlots(ctx: PlanContext): Asked | null {
  const allowed = allowedExercises(ctx)
  const asked = {} as Asked
  for (const key of STRENGTH_KEYS) {
    asked[key] = {}
    for (const slot of STRENGTH_SLOTS[key]) {
      const options = candidates(slot, allowed)
      if (options.length === 0) return null
      asked[key][slot.key] = options
    }
  }
  return asked
}

const strictObject = (properties: Record<string, object>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

export function picksSchema(asked: Asked) {
  return strictObject(
    Object.fromEntries(
      STRENGTH_KEYS.map(key => [
        key,
        strictObject(
          Object.fromEntries(
            Object.entries(asked[key]).map(([slot, options]) => [
              slot,
              { type: 'string', enum: options.map(e => e.id) },
            ])
          )
        ),
      ])
    )
  )
}

export const SYSTEM_PROMPT = `You choose exercises for complete beginners at the gym. You get a person's goal and the exercises that suit them, grouped by slot. Pick one exercise id for each slot.

- fullA and fullB are the two sessions of one plan, and shortA and shortB are the two sessions of another. The sessions alternate.
- Use an exercise at most once within a session. Give A and B different pulling exercises when there is a choice.
- Prefer exercises that are simple to set up and easy to learn, and that suit the goal.`

const GOAL_TEXT: Record<Goal, string> = {
  muscle: 'build muscle',
  fat: 'lose fat while keeping strength',
  fit: 'get generally fit and strong',
}

export function userPrompt({ goal, days }: PickInput, asked: Asked): string {
  const describe = (e: Exercise) => `${e.id} (${e.name}; ${e.equipment}; level ${e.level} of 3)`
  const slots = STRENGTH_KEYS.flatMap(key =>
    Object.entries(asked[key]).map(([slot, options]) => `${key}.${slot}: ${options.map(describe).join(', ')}`)
  )
  return `Goal: ${GOAL_TEXT[goal]}\nDays a week: ${days}\n\n${slots.join('\n')}`
}

/** One wrong choice throws the whole answer away. We never patch it up. */
export function parsePicks(text: string, ctx: PlanContext): Picks | null {
  const asked = askedSlots(ctx)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!asked || !isObject(raw)) return null

  const picks = {} as Picks
  for (const key of STRENGTH_KEYS) {
    const session = raw[key]
    if (!isObject(session)) return null
    picks[key] = {}
    for (const [slot, options] of Object.entries(asked[key])) {
      const match = options.find(e => e.id === session[slot])
      if (!match || Object.values(picks[key]).includes(match.id)) return null
      picks[key][slot] = match.id
    }
  }
  return picks
}
