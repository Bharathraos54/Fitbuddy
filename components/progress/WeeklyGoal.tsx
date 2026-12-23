'use client'

import { useSyncExternalStore } from 'react'
import { HEADING } from '@/components/Screen'
import { GOAL_WEEKS, weeklyGoal, type GoalWeek } from '@/lib/workouts/progress'

type Props = { finished: string[]; goal: number }

const card = 'rounded-2xl border border-line bg-white p-4'
const date = (day: number) => new Date(day * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** Weeks depend on the date where the person is, which only their browser knows. */
const useToday = () =>
  useSyncExternalStore(
    () => () => {},
    () => new Date().toDateString(),
    () => null
  )

export default function WeeklyGoal({ finished, goal }: Props) {
  const today = useToday()
  if (!today) return <div className="h-96" aria-hidden />
  const progress = weeklyGoal(finished.map(f => new Date(f)), goal, new Date(today))
  if (!progress) return null
  const { weeks, thisWeek, goalsMet, overtime } = progress
  const total = goal * GOAL_WEEKS

  return (
    <>
      <section aria-labelledby="this-week" className={card}>
        <h2 id="this-week" className="font-semibold">This week</h2>
        <p className={`${HEADING} mt-1 text-3xl`}>{thisWeek.done} of {goal} <span className="text-lg">sessions</span></p>
        <Bar done={thisWeek.done} goal={goal} />
        <p className="mt-3 text-sm">
          {thisWeek.toGo === 0
            ? '✓ You met your goal for the week.'
            : `${thisWeek.toGo} to go, with ${count(thisWeek.daysLeft, 'day')} left.${thisWeek.toGo > thisWeek.daysLeft ? ' Any session you do still counts.' : ''}`}
        </p>
      </section>

      <section aria-labelledby="four-weeks" className={card}>
        <h2 id="four-weeks" className="font-semibold">Your 4-week goal</h2>
        <p className={`${HEADING} mt-1 text-3xl`}>{finished.length} of {total} <span className="text-lg">sessions</span></p>
        <p className="mt-1 text-sm text-muted">
          {goalsMet} of {GOAL_WEEKS} weekly goals met.
          {overtime && finished.length < total && ' Your 4 weeks have passed, but your plan waits for you, so carry on.'}
        </p>
        <ol className="mt-4 space-y-4">
          {weeks.map((w, i) => (
            <li key={w.from}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span><span className="font-semibold">Week {i + 1}</span> <span className="text-muted">{date(w.from)} to {date(w.to)}</span></span>
                <span className={w.done >= goal ? 'font-semibold text-green-800' : 'text-muted'}>{status(w, goal)}</span>
              </div>
              <Bar done={w.done} goal={goal} />
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function status({ done, state }: GoalWeek, goal: number): string {
  if (done >= goal) return `✓ ${done} of ${goal}`
  if (state === 'ahead') return 'Not started'
  return state === 'past' ? `${done} of ${goal}, missed by ${goal - done}` : `${done} of ${goal} so far`
}

/** One block per session. The words beside it say the same thing. */
function Bar({ done, goal }: { done: number; goal: number }) {
  return (
    <div aria-hidden className="mt-2 flex gap-1.5">
      {Array.from({ length: goal }, (_, i) => (
        <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? 'bg-accent' : 'bg-line'}`} />
      ))}
    </div>
  )
}
