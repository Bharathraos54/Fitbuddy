import type { Exercise } from '../exercises/types.ts'
import type { PlannedExercise } from '../safety/plan-rules.ts'

/** "2 sets of 8–12 reps, starting at 20 kg", or "at 25 kg" once they have a weight of their own. */
export function dose(item: PlannedExercise, e: Exercise, ownKg?: number): string {
  const range = `${item.target.min}–${item.target.max}`
  if (e.measure === 'minutes') return `${range} minutes, at a pace where you can still talk`
  const unit = e.measure === 'seconds' ? 'seconds' : 'reps'
  const sets = `${item.sets} ${item.sets === 1 ? 'set' : 'sets'} of ${range} ${unit}${e.perSide ? ' each side' : ''}`
  if (item.startKg === 0) return sets
  if (ownKg !== undefined) return ownKg > 0 ? `${sets} at ${ownKg} kg${inEachHand(e)}` : sets
  return `${sets}, starting at ${item.startKg} kg${inEachHand(e)}`
}

export const inEachHand = (e: Exercise) => (e.load.kind === 'weight' && e.load.perHand ? ' in each hand' : '')
