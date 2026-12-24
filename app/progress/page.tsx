import Link from 'next/link'
import { redirect } from 'next/navigation'
import Lifts from '@/components/progress/Lifts'
import WeeklyGoal from '@/components/progress/WeeklyGoal'
import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'
import { createClient } from '@/lib/supabase-server'
import { loadContext, loadPast, loadProgram } from '@/lib/workouts/load'

export default async function ProgressPage() {
  const db = await createClient()
  const loaded = await loadProgram(db)
  if (!loaded) redirect('/plan')
  const { program, workouts } = loaded
  const finished = workouts.flatMap(w => w.completed_at ?? [])
  const past = await loadPast(db, program, workouts, await loadContext(db, program))

  return (
    <Screen>
      <header className="flex items-center pt-4 pb-3">
        <Link href="/plan" className="flex min-h-11 items-center font-semibold text-accent">← My plan</Link>
      </header>
      <main className="flex-1 space-y-5 pt-1 pb-8">
        <h1 className={`${HEADING} text-2xl`}>My progress</h1>
        {finished.length === 0 ? (
          <>
            <p className="text-muted">
              Your goal is {program.days_per_week} sessions a week for 4 weeks. The first week starts when you finish your first workout.
            </p>
            <Link href="/plan" className={PRIMARY_BUTTON}>See my next session</Link>
          </>
        ) : (
          <>
            <WeeklyGoal finished={finished} goal={program.days_per_week} />
            <Lifts past={past} />
            <p className="text-sm text-muted">This is for your current plan. Weights show the lightest set you did, from your first session to your latest. Tap an exercise to see every session.</p>
          </>
        )}
      </main>
    </Screen>
  )
}
