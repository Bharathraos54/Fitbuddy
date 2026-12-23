import Link from 'next/link'
import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'
import { createClient } from '@/lib/supabase-server'

type Session = {
  id: string
  name: string
  routine_exercises: { id: string; exercise_name: string; sort_order: number }[]
}

export default async function WorkoutsPage() {
  const supabase = await createClient()
  // Only sessions from the current plan. Routines from the first version stay in the database.
  const { data } = await supabase
    .from('routines')
    .select('id, name, routine_exercises(id, exercise_name, sort_order)')
    .not('program_id', 'is', null)
    .order('created_at', { ascending: false })
    .returns<Session[]>()
  const sessions = data ?? []

  return (
    <Screen>
      <header className="flex items-center justify-between pt-4 pb-3">
        <Link href="/plan" className="flex min-h-11 items-center font-semibold text-accent">← My plan</Link>
        <span className={HEADING}>FitBuddy</span>
      </header>
      <main className="flex-1 space-y-4 pt-3 pb-8">
        <h1 className={`${HEADING} text-2xl`}>Choose a session</h1>
        {sessions.length === 0 && (
          <>
            <p className="text-muted">You don’t have a plan yet, so there are no sessions to start.</p>
            <Link href="/onboarding" className={PRIMARY_BUTTON}>Build my plan</Link>
          </>
        )}
        {sessions.map(s => (
          <section key={s.id} className="space-y-3 rounded-2xl border border-line bg-white p-4">
            <h2 className={`${HEADING} text-lg`}>{s.name}</h2>
            <ul className="text-sm text-muted">
              {s.routine_exercises
                .toSorted((a, b) => a.sort_order - b.sort_order)
                .map(e => <li key={e.id}>{e.exercise_name}</li>)}
            </ul>
            <Link href={`/workouts/${s.id}/session`} className={PRIMARY_BUTTON}>Start {s.name}</Link>
          </section>
        ))}
      </main>
    </Screen>
  )
}
