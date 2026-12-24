import type { Exercise, Level } from '../exercises/types.ts'
import type { Plan } from '../safety/plan-rules.ts'
import type { Sex } from './answers.ts'

// The weight someone starts an exercise with. After that, only what they log counts.
// Sex changes nothing else: not the exercises, the split, the sets or the reps.
// Sources and reasons: docs/safety-rules.md, section 5.

/** Average strength of untrained women as a share of men's. */
export const WOMEN_TO_MEN = { upper: 0.55, lower: 0.65 } as const
/** Our own estimate, not research. A trainer should check it. */
export const EXPERIENCED = 1.5

export type StartGroup = 'light' | 'new_man' | 'experienced' | 'experienced_man'

/** Anyone we are unsure about gets the lighter start, including "prefer not to say". */
export function startGroup({ sex, experienced, level, gentle }: { sex: Sex; experienced: boolean; level: Level; gentle: boolean }): StartGroup {
  if (gentle || level === 1) return 'light'
  if (experienced) return sex === 'male' ? 'experienced_man' : 'experienced'
  return sex === 'male' ? 'new_man' : 'light'
}

const LOWER = ['squat', 'lunge', 'hinge', 'leg_isolation']

export function startWeight(e: Exercise, group: StartGroup): number {
  if (e.load.kind !== 'weight') return 0
  const { startKg, maxStartKg, stepKg } = e.load
  const share = LOWER.includes(e.pattern) ? WOMEN_TO_MEN.lower : WOMEN_TO_MEN.upper
  const man = Math.round(startKg / share / stepKg) * stepKg
  const down = (kg: number) => Math.floor(kg / stepKg) * stepKg
  const kg = { light: startKg, new_man: man, experienced: down(startKg * EXPERIENCED), experienced_man: down(man * EXPERIENCED) }[group]
  return Math.min(maxStartKg, Math.max(startKg, kg))
}

export function withStartWeights(plan: Plan, group: StartGroup, find: (id: string) => Exercise | undefined): Plan {
  return {
    weeks: plan.weeks.map(w => ({
      sessions: w.sessions.map(s => ({
        ...s,
        exercises: s.exercises.map(x => {
          const e = find(x.exerciseId)
          return e ? { ...x, startKg: startWeight(e, group) } : x
        }),
      })),
    })),
  }
}
