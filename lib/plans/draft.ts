import { getExercise } from '../exercises/library.ts'
import type { Level, Place, StressArea } from '../exercises/types.ts'
import { checkPlan, type Plan, type PlanContext } from '../safety/plan-rules.ts'
import { screen, type Restrictions } from '../safety/screening.ts'
import type { WritePlan } from './ai-shared.ts'
import { DAYS, EXPERIENCES, GOALS, isObject, levelFrom, oneOf, PLACES, SEXES, type Days, type Experience, type Goal, type OnboardingAnswers, type Sex } from './answers.ts'
import { ADULT_AGE, bodyBands, bodyEffects, bodyMessages, capLevel, parseBody, type Body } from './body.ts'
import { checkQuality } from './quality.ts'
import { buildOptions, isSplit, PLAN_TYPES, SPLIT_TYPES, type PlanOption, type PlanSource, type PlanType } from './engine.ts'
import { buildSplitOptions, checkSplit, splitReason, SPLIT_WEEKS, type SplitPerson } from './splits.ts'
import { startGroup, withStartWeights } from './weights.ts'

// A draft is the plan before it is saved. It lives in the browser until the person
// has an account. It holds the limits a plan must follow, never the health answers.

export type Draft = {
  goal: Goal
  experience: Experience
  sex: Sex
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
  const { goal, days, place, body, health, experience, sex } = answers
  const screened = screen(health)
  if (screened.outcome !== 'ok') return screened

  const { restrictions } = screened
  const effects = bodyEffects(body)
  const messages = [...bodyMessages(effects, goal), ...screened.messages]
  const level = capLevel(levelFrom(answers.ability), effects)
  // Splits are for people who have trained before, can do the basics and have no limits.
  const wantsSplit = experience === 'some' && !restrictions.gentle
  const standardCtx: PlanContext = { place, level, daysPerWeek: days, restrictions }
  const splitCtx: PlanContext = { ...standardCtx, experienced: true }
  // We never suggest losing fat to someone underweight.
  const safeGoal: Goal = effects.underweight && goal === 'fat' ? 'fit' : goal
  const person: SplitPerson = { supported: effects.supported, fatLoss: safeGoal === 'fat' }

  const splits = wantsSplit && level > 1 ? buildSplitOptions(safeGoal, splitCtx, person) : null
  const experienced = splits !== null
  const ctx = experienced ? splitCtx : standardCtx
  if (wantsSplit && level === 1 && !effects.older) {
    messages.push('You’ve trained before, but one of your answers about what you can do today was at our starting level. So we begin with the basics, and you can build up from there.')
  }
  const built = splits ?? buildOptions(goal, ctx, effects)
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
      const written = await write({
        goal: safeGoal,
        days, place, level,
        type: recommended.type,
        ...bodyBands(body, effects),
        ...(experienced && { experienced }),
      })
      // Checked again here, so no writer can skip the checks.
      const checked = written && checkPlan(written.plan, ctx)
      if (written && checked?.ok) {
        const { type } = written
        const option: PlanOption = { type, source: 'ai', plan: checked.plan }
        if (experienced && isSplit(type) && checkSplit(checked.plan, ctx, type, person).length === 0) {
          // The AI may choose another split than we would. Its choice comes first, with our reason for that split.
          built.options = [option, ...built.options.filter(o => o.type !== type)]
          built.reason = splitReason(type, days)
        }
        if (!experienced && !isSplit(type) && type === recommended.type && checkQuality(checked.plan, ctx, type, effects.supported).length === 0) {
          built.options = [option, ...built.options.slice(1)]
        }
      }
    } catch (err) {
      console.error('AI plan failed, using the standard one:', err instanceof Error ? err.message : err)
    }
  }
  const start = startGroup({ sex, experienced, level, gentle: restrictions.gentle })
  const options = built.options.map(o => ({ ...o, plan: withStartWeights(o.plan, start, getExercise) }))
  return { outcome: 'ok', draft: { goal, experience, sex, days, place, level, body, restrictions, messages, reason: built.reason, options } }
}

// ─── Saving ──────────────────────────────────────────────────

const PRIMARY_GOAL: Record<Goal, string> = { muscle: 'build_muscle', fat: 'lose_weight', fit: 'stay_healthy' }
const AREAS: StressArea[] = ['knee', 'lower_back', 'shoulder', 'wrist']

export type SaveInput = {
  /** Null when they preferred not to say. */
  gender: 'female' | 'male' | null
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
  // A draft made before these questions existed still saves, with the lighter weights it has.
  const { goal, days, place, level, options, experience = 'new', sex = 'not_said' } = input.draft
  const body = parseBody(input.draft.body)
  if (!body || body.age < ADULT_AGE) return null
  const restrictions = parseRestrictions(input.draft.restrictions)
  if (!restrictions || !oneOf([...PLAN_TYPES, ...SPLIT_TYPES], type) || !oneOf(EXPERIENCES, experience) || !oneOf(SEXES, sex) || !oneOf(GOALS, goal) || !oneOf(DAYS, days)) return null
  if (!oneOf(PLACES, place) || !oneOf([1, 2, 3] as const, level) || !Array.isArray(options)) return null
  if (capLevel(level, bodyEffects(body)) !== level) return null
  if (restrictions.gentle && type !== 'short') return null
  const experienced = isSplit(type)
  if (experienced && (experience !== 'some' || level === 1 || !SPLIT_WEEKS[days][type])) return null

  const option: unknown = options.find(o => isObject(o) && o.type === type)
  if (!isObject(option) || !oneOf(['ai', 'template'] as const, option.source)) return null
  const checked = checkPlan(option.plan, { place, level, daysPerWeek: days, restrictions, experienced })
  if (!checked.ok) return null

  return {
    gender: sex === 'not_said' ? null : sex,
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
