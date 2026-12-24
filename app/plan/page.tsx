import Link from 'next/link'
import NextSession from '@/components/plan/NextSession'
import PlanView from '@/components/plan/PlanView'
import Screen, { HEADING, PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'
import type { Days } from '@/lib/plans/answers'
import { sessionMinutes, TRAINING_DAYS } from '@/lib/plans/engine'
import { STOP_MESSAGE } from '@/lib/safety/screening'
import { createClient } from '@/lib/supabase-server'
import { loadProgram, type Program } from '@/lib/workouts/load'
import { findWorkout, nextSlot, plannedSession, type Workout } from '@/lib/workouts/session'

export default async function PlanPage() {
  const loaded = await loadProgram(await createClient())

  return (
    <Screen>
      <header className="flex items-center justify-between pt-4 pb-3">
        <span className={HEADING}>FitBuddy</span>
        <Link href="/account" className="flex min-h-11 items-center text-sm font-semibold text-accent">Account</Link>
      </header>
      <main className="flex-1 space-y-5 pt-3 pb-8">
        {loaded ? (
          <Week {...loaded} />
        ) : (
          <>
            <h1 className={`${HEADING} text-2xl`}>Your 4-week plan</h1>
            <p className="text-muted">You don’t have a plan yet. It takes about 90 seconds to build one.</p>
            <Link href="/onboarding" className={PRIMARY_BUTTON}>Build my plan</Link>
          </>
        )}
      </main>
    </Screen>
  )
}

function Week({ program, workouts }: { program: Program; workouts: Workout[] }) {
  const { plan } = program
  const next = nextSlot(plan, workouts)
  const week = next?.week ?? plan.weeks.length
  const sessions = plan.weeks[week - 1].sessions
  const isDone = (position: number) => Boolean(findWorkout(workouts, { week, position })?.completed_at)
  const done = sessions.filter((_, i) => isDone(i + 1)).length
  const finished = workouts.flatMap(w => w.completed_at ?? []).sort()
  const session = next && plannedSession(plan, next)

  return (
    <>
      <div>
        <h1 className={`${HEADING} text-2xl`}>{next ? `Week ${week} of ${plan.weeks.length}` : 'You finished your 4 weeks'}</h1>
        <p className="mt-1 text-sm text-muted">
          {next ? `${done} of ${sessions.length} sessions done` : `${finished.length} sessions done. That’s a real habit.`}
        </p>
        <div aria-hidden className="mt-3 flex gap-1.5">
          {sessions.map((_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? 'bg-accent' : 'bg-line'}`} />
          ))}
        </div>
      </div>

      {next && session ? (
        <NextSession
          href={`/workout/${next.week}/${next.position}`}
          name={session.name}
          detail={`${session.exercises.length} exercises · about ${sessionMinutes(session)} minutes, with a warm-up`}
          started={Boolean(findWorkout(workouts, next))}
          lastFinished={finished.at(-1) ?? null}
          days={TRAINING_DAYS[program.days_per_week as Days]}
        />
      ) : (
        <Link href="/onboarding" className={PRIMARY_BUTTON}>Build my next plan</Link>
      )}

      <section aria-labelledby="sessions">
        <h2 id="sessions" className="mb-2 font-semibold">Sessions in week {week}</h2>
        <ol className="divide-y divide-line rounded-2xl border border-line bg-white px-4">
          {sessions.map((s, i) => (
            <li key={i}>
              <Link href={`/workout/${week}/${i + 1}`} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span>
                  <span className="block font-semibold">{s.name}</span>
                  <span className="text-sm text-muted">About {sessionMinutes(s)} minutes</span>
                </span>
                <span className={`text-sm font-semibold ${isDone(i + 1) ? 'text-green-800' : 'text-accent'}`}>
                  {isDone(i + 1) ? '✓ Done' : 'View'}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-muted">Missed a day? Nothing is skipped. Your plan waits for you.</p>
      </section>

      <Link href="/progress" className="flex min-h-14 items-center justify-between rounded-2xl border border-line bg-white px-4 font-semibold">
        My progress <span aria-hidden className="text-accent">→</span>
      </Link>

      <details className="group rounded-2xl border border-line bg-white">
        <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between px-4 font-semibold [&::-webkit-details-marker]:hidden">
          About my 4-week plan
          <span aria-hidden className="text-muted transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="border-t border-line p-4">
          <PlanView type={program.plan_type} plan={plan} />
        </div>
      </details>

      <p className="rounded-2xl border border-line bg-white p-4 text-sm">{STOP_MESSAGE}</p>
      <Link href="/onboarding" className={`${TEXT_BUTTON} flex items-center justify-center`}>
        My goal, schedule or health has changed
      </Link>
    </>
  )
}
