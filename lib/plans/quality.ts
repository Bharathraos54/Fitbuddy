import { getExercise } from '../exercises/library.ts'
import type { Exercise } from '../exercises/types.ts'
import { allowedExercises, type Plan, type PlanContext, type Problem } from '../safety/plan-rules.ts'
import { OWN_WEIGHT, sessionMinutes, sizeOrder, type StandardType } from './engine.ts'

// Is this a sensible plan, not only a safe one? checkPlan covers safety. An AI plan must
// pass both. The numbers are our own judgement: a trainer still has to review them.

export const QUALITY = {
  minutes: { min: 20, max: { full: 50, cardio: 50, short: 35 } satisfies Record<StandardType, number> },
  /** The most sets in a week. Our standard plans reach 21 for legs, 9 for push and pull, and 9 for arms at home. */
  weeklySets: { legs: 21, push: 12, pull: 12, core: 15, arms: 9 },
} as const

// Decided with Bharath, 23 Dec 2026, after comparing plans.
/** Fewer exercises, with more practice of each. Someone strong can still be new to the gym. */
export const MAX_EXERCISES = 5
export const FIRST_TIMER_MAIN_SETS = 3
/** Needs balance, with nobody there to help. At home, only for people who are strong for a beginner. */
const NEEDS_BALANCE = new Set(['reverse-lunge'])
/** The least cardio in a cardio session, when there are two machines to split it between. */
export const MIN_CARDIO_MINUTES = 20
export const cardioChoices = (list: Exercise[]) => list.filter(e => e.pattern === 'cardio').length

export type Group = keyof typeof QUALITY.weeklySets
export function groupOf(e: Exercise): Group | 'cardio' {
  if (e.pattern === 'push' || e.pattern === 'overhead_push') return 'push'
  if (e.pattern === 'pull' || e.pattern === 'core' || e.pattern === 'arms' || e.pattern === 'cardio') return e.pattern
  return 'legs'
}
const isMain = (e: Exercise) => sizeOrder(e) === 0

export function checkQuality(plan: Plan, ctx: PlanContext, type: StandardType, supported = false): Problem[] {
  const problems: Problem[] = []
  const allowed = allowedExercises(ctx)
  // Some places and levels have nothing suitable for a group, so we can't ask for it.
  const canCover = (group: Group) => allowed.some(e => groupOf(e) === group && (group !== 'legs' || isMain(e)))

  plan.weeks.forEach((week, w) => {
    const sets: Record<string, number> = {}
    let core = false

    week.sessions.forEach((session, s) => {
      const path = `weeks[${w}].sessions[${s}]`
      const fail = (message: string) => problems.push({ path, message })
      const chosen = session.exercises.flatMap(item => getExercise(item.exerciseId) ?? [])
      const isCardio = chosen.some(e => e.pattern === 'cardio')

      session.exercises.forEach((item, i) => {
        const group = groupOf(chosen[i])
        sets[group] = (sets[group] ?? 0) + item.sets
      })
      core ||= chosen.some(e => e.pattern === 'core')

      if (chosen.length > MAX_EXERCISES) fail(`A beginner does at most ${MAX_EXERCISES} exercises`)
      if (ctx.place === 'home_dumbbells' && ctx.level < 3) {
        const hard = chosen.find(e => NEEDS_BALANCE.has(e.id))
        const easier = allowed.find(e => groupOf(e) === 'legs' && isMain(e) && !NEEDS_BALANCE.has(e.id) && !chosen.includes(e))
        if (hard && easier) fail(`${hard.name} needs a lot of balance. Use something easier to do alone at home, such as ${easier.name}`)
      }
      if (ctx.level === 1 && !ctx.restrictions.gentle) {
        // Week 1 is lighter for everyone.
        const short = w > 0 && session.exercises.find((x, i) => groupOf(chosen[i]) !== 'cardio' && isMain(chosen[i]) && x.sets < FIRST_TIMER_MAIN_SETS)
        if (short) fail(`${getExercise(short.exerciseId)?.name} needs ${FIRST_TIMER_MAIN_SETS} sets, because this is a first-timer`)
      }
      if (isCardio && type !== 'short' && cardioChoices(allowed) > 1) {
        const total = session.exercises.reduce((sum, x, i) => sum + (groupOf(chosen[i]) === 'cardio' ? x.target.min : 0), 0)
        if (total < MIN_CARDIO_MINUTES) fail(`Needs at least ${MIN_CARDIO_MINUTES} minutes of cardio in total`)
      }
      if (!isCardio) {
        for (const group of ['legs', 'push', 'pull'] as const) {
          const covered = chosen.some(e => groupOf(e) === group && (group !== 'legs' || isMain(e)))
          if (!covered && canCover(group)) fail(`Needs a ${group === 'legs' ? 'main leg' : group} exercise`)
        }
      }
      if (chosen.some((e, i) => i > 0 && sizeOrder(e) < sizeOrder(chosen[i - 1]))) {
        fail('Order must be bigger exercises, then smaller ones, then core')
      }

      const minutes = sessionMinutes(session)
      const most = QUALITY.minutes.max[type]
      if (minutes < QUALITY.minutes.min || minutes > most) {
        fail(`Takes about ${minutes} minutes. It must take ${QUALITY.minutes.min} to ${most}`)
      }

      if (supported) {
        for (const e of chosen.filter(x => OWN_WEIGHT.has(x.id))) {
          const better = allowed.find(
            x => groupOf(x) === groupOf(e) && !OWN_WEIGHT.has(x.id) && !chosen.includes(x) && sizeOrder(x) === sizeOrder(e)
          )
          if (better) fail(`${e.name} holds up a lot of body weight. Use something more supportive, such as ${better.name}`)
        }
      }
    })

    const path = `weeks[${w}]`
    for (const [group, most] of Object.entries(QUALITY.weeklySets)) {
      if ((sets[group] ?? 0) > most) problems.push({ path, message: `${sets[group]} sets a week for ${group}. The most is ${most}` })
    }
    if (type !== 'short' && !core && canCover('core')) problems.push({ path, message: 'Needs a core exercise' })
  })
  return problems
}
