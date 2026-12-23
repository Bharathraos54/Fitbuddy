import { getExercise } from '@/lib/exercises/library'
import { REASONS } from '@/lib/exercises/reasons'
import type { Days } from '@/lib/plans/answers'
import { PLAN_TEXT, sessionMinutes, TRAINING_DAYS, type PlanType } from '@/lib/plans/engine'
import type { Plan } from '@/lib/safety/plan-rules'
import { dose } from '@/lib/workouts/dose'
import { HEADING } from '@/components/Screen'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Week 1 in detail, then how the four weeks work. */
export default function PlanView({ type, plan }: { type: PlanType; plan: Plan }) {
  const week = plan.weeks[0].sessions
  const days = TRAINING_DAYS[week.length as Days]
  const steady = plan.weeks[1].sessions
  const minutes = [...week, ...steady].map(sessionMinutes)
  const [least, most] = [Math.min(...minutes), Math.max(...minutes)]

  return (
    <div className="space-y-4">
      <div>
        <h2 className={`${HEADING} text-xl`}>{PLAN_TEXT[type].title}</h2>
        <p className="mt-1 text-sm text-muted">{PLAN_TEXT[type].summary}</p>
        <p className="mt-2 text-sm font-semibold">
          {week.length} days a week · about {least === most ? most : `${least}–${most}`} minutes
        </p>
      </div>

      <ul className="grid grid-cols-7 gap-1 text-center text-xs font-semibold" aria-label="Suggested training days">
        {WEEKDAYS.map(d => (
          <li
            key={d}
            className={`rounded-lg py-2.5 ${days.includes(d) ? 'bg-ink text-white' : 'border border-line text-muted'}`}
          >
            {d}
            <span className="sr-only">{days.includes(d) ? ': training' : ': rest'}</span>
          </li>
        ))}
      </ul>

      <h3 className="pt-1 font-semibold">Week 1</h3>
      {week.map((session, i) => (
        <details key={days[i]} open={i === 0} className="group rounded-2xl border border-line bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-semibold">
                {days[i]}: {session.name}
              </span>
              <span className="text-sm text-muted">
                {session.exercises.length} exercises · about {sessionMinutes(session)} minutes
              </span>
            </span>
            <span aria-hidden className="text-muted transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="divide-y divide-line border-t border-line px-4">
            {session.exercises.map(item => {
              const e = getExercise(item.exerciseId)
              return (
                e && (
                  <li key={e.id} className="py-3 text-sm">
                    <p className="text-base font-semibold">{e.name}</p>
                    <p>{dose(item, e)}</p>
                    <p className="mt-1 text-muted">Why it’s here: {item.reason && `${REASONS[item.reason].text} `}{e.why}</p>
                  </li>
                )
              )
            })}
          </ul>
        </details>
      ))}

      <p className="text-sm text-muted">
        Weeks 2 to 4 repeat these sessions so you can learn them
        {steady[0].exercises[0].sets > week[0].exercises[0].sets ? ', with one more set per strength exercise' : ''}.
        Weights only go up once you’ve shown you’re ready.
      </p>
    </div>
  )
}
