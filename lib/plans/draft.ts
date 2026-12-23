import type { Level, Place, StressArea } from '../exercises/types.ts'
import { checkPlan, type Plan } from '../safety/plan-rules.ts'
import { screen, type Restrictions } from '../safety/screening.ts'
import type { WritePlan } from './ai.ts'
import { DAYS, GOALS, isObject, levelFrom, oneOf, PLACES, type Days, type Goal, type OnboardingAnswers } from './answers.ts'
import { ADULT_AGE, bodyBands, bodyEffects, bodyMessages, capLevel, parseBody, type Body } from './body.ts'
import { checkQuality } from './quality.ts'
import { buildOptions, PLAN_TYPES, type PlanOption, type PlanSource, type PlanType } from './engine.ts'

// A draft is the plan before it is saved. It lives in the browser until the person
// has an account. It holds the limits a plan must follow, never the health answers.

export type Draft = {
  goal: Goal
  days: Days
  place: Place
  level: Level
  body: Body
  restrictions: Restrictions
  reason: string
  messages: string[]
  /** Recommended plan first. */
  options: PlanOption[]
}

export type DraftResult =
  | { outcome: 'ok'; draft: Draft }
  | { outcome: 'not_eligible' | 'incomplete' | 'see_professional_first'; messages: string[] }

export async function createDraft(answers: OnboardingAnswers, write?: WritePlan): Promise<DraftResult> {
  const { goal, days, place, body, health } = answers
  const screened = screen(health)
  if (screened.outcome !== 'ok') return screened

  const { restrictions } = screened
  const effects = bodyEffects(body)
  const messages = [...bodyMessages(effects, goal), ...screened.messages]
  const level = capLevel(levelFrom(answers.ability), effects)
  const ctx = { place, level, daysPerWeek: days, restrictions }

  const built = buildOptions(goal, ctx, effects)
  if (!built) {
    return {
      outcome: 'see_professional_first',
      messages: [
        'We don’t have enough exercises that suit everything you told us. A physiotherapist or qualified trainer can build a plan around you.',
      ],
    }
  }

  // The AI may write the recommended plan. The others stay standard. Anyone who ticked a
  // health question gets rules-only plans, so nothing the AI sees can hint at their health.
  const [recommended] = built.options
  if (write && health.flags.length === 0) {
    try {
      const plan = await write({
        // We never suggest losing fat to someone underweight.
        goal: effects.underweight && goal === 'fat' ? 'fit' : goal,
        days, place, level,
        type: recommended.type,
        ...bodyBands(body, effects),
      })
      // Checked again here, so no writer can skip the checks.
      const checked = plan && checkPlan(plan, ctx)
      if (checked?.ok && checkQuality(checked.plan, ctx, recommended.type, effects.supported).length === 0) {
        built.options[0] = { type: recommended.type, source: 'ai', plan: checked.plan }
      }
    } catch (err) {
      console.error('AI plan failed, using the standard one:', err instanceof Error ? err.message : err)
    }
  }
  return { outcome: 'ok', draft: { goal, days, place, level, body, restrictions, messages, ...built } }
}

// ─── Saving ──────────────────────────────────────────────────

const PRIMARY_GOAL: Record<Goal, string> = { muscle: 'build_muscle', fat: 'lose_weight', fit: 'stay_healthy' }
const AREAS: StressArea[] = ['knee', 'lower_back', 'shoulder', 'wrist']

export type SaveInput = {
  primaryGoal: string
  days: Days
  place: Place
  level: Level
  body: Body
  restrictions: Restrictions
  type: PlanType
  source: PlanSource
  plan: Plan
}

function parseRestrictions(v: unknown): Restrictions | null {
  if (!isObject(v)) return null
  const { gentle, avoidStress, avoidLyingFlat, avoidStaticHolds } = v
  if (typeof gentle !== 'boolean' || typeof avoidLyingFlat !== 'boolean' || typeof avoidStaticHolds !== 'boolean') return null
  if (!Array.isArray(avoidStress) || !avoidStress.every((a): a is StressArea => oneOf(AREAS, a))) return null
  // screen() makes every limited plan gentle, so anything else did not come from us.
  if (!gentle && (avoidStress.length > 0 || avoidLyingFlat || avoidStaticHolds)) return null
  return { gentle, avoidStress: [...new Set(avoidStress)], avoidLyingFlat, avoidStaticHolds }
}

/** The browser sends the draft back, so nothing in it is trusted: the plan is checked again in full. */
export function parseSave(input: unknown): SaveInput | null {
  if (!isObject(input) || !isObject(input.draft)) return null
  const { type } = input
  const { goal, days, place, level, options } = input.draft
  const body = parseBody(input.draft.body)
  if (!body || body.age < ADULT_AGE) return null
  const restrictions = parseRestrictions(input.draft.restrictions)
  if (!restrictions || !oneOf(PLAN_TYPES, type) || !oneOf(GOALS, goal) || !oneOf(DAYS, days)) return null
  if (!oneOf(PLACES, place) || !oneOf([1, 2, 3] as const, level) || !Array.isArray(options)) return null
  if (capLevel(level, bodyEffects(body)) !== level) return null
  if (restrictions.gentle && type !== 'short') return null

  const option: unknown = options.find(o => isObject(o) && o.type === type)
  if (!isObject(option) || !oneOf(['ai', 'template'] as const, option.source)) return null
  const checked = checkPlan(option.plan, { place, level, daysPerWeek: days, restrictions })
  if (!checked.ok) return null

  return {
    primaryGoal: PRIMARY_GOAL[goal],
    days,
    place,
    level,
    body,
    restrictions,
    type,
    source: option.source,
    plan: checked.plan,
  }
}
