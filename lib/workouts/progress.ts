// The weekly goal. Seven-day weeks that start with the first finished workout, so nobody
// starts behind, and rest days never count against anyone.

export const GOAL_WEEKS = 4

export type GoalWeek = { from: number; to: number; done: number; state: 'past' | 'now' | 'ahead' }
export type WeeklyGoal = {
  weeks: GoalWeek[]
  thisWeek: { done: number; toGo: number; daysLeft: number }
  goalsMet: number
  /** More than four weeks since the first workout. */
  overtime: boolean
}

/** Whole days, by the calendar where the person is, so clock changes can't shift one. */
export const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000

/** Null before the first finished workout. */
export function weeklyGoal(finished: Date[], goal: number, today: Date): WeeklyGoal | null {
  if (finished.length === 0) return null
  const days = finished.map(dayNumber)
  const start = Math.min(...days)
  const now = Math.max(dayNumber(today), ...days)
  const current = Math.floor((now - start) / 7)
  const doneIn = (week: number) => days.filter(d => Math.floor((d - start) / 7) === week).length

  const weeks = Array.from({ length: GOAL_WEEKS }, (_, w): GoalWeek => ({
    from: start + w * 7,
    to: start + w * 7 + 6,
    done: doneIn(w),
    state: w < current ? 'past' : w === current ? 'now' : 'ahead',
  }))
  const done = doneIn(current)
  return {
    weeks,
    thisWeek: { done, toGo: Math.max(0, goal - done), daysLeft: start + current * 7 + 7 - now },
    goalsMet: weeks.filter(w => w.done >= goal).length,
    overtime: current >= GOAL_WEEKS,
  }
}
