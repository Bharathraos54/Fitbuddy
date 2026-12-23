import { notFound, redirect } from 'next/navigation'
import Screen from '@/components/Screen'
import type { Drawing } from '@/components/workout/ExerciseGuide'
import WorkoutFlow from '@/components/workout/WorkoutFlow'
import { sessionMinutes } from '@/lib/plans/engine'
import { createClient } from '@/lib/supabase-server'
import { loadContext, loadProgram, loadSets } from '@/lib/workouts/load'
import { findWorkout, parseSlot, plannedSession, workoutItems, type LoggedSet } from '@/lib/workouts/session'

const IMAGES = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/exercise-images/`

export default async function WorkoutPage({ params }: { params: Promise<{ week: string; position: string }> }) {
  const { week, position } = await params
  const db = await createClient()
  const loaded = await loadProgram(db)
  if (!loaded) redirect('/plan')
  const { program, workouts } = loaded
  const slot = parseSlot(week, position)
  const session = slot && plannedSession(program.plan, slot)
  if (!session) notFound()

  const workout = findWorkout(workouts, slot)
  const ctx = await loadContext(db, program)
  const items = workoutItems(session, slot, program.plan_type, workout?.swaps ?? {}, ctx)
  const ids = items.map(i => i.item.exerciseId)
  const earlier = workouts.filter(w => w.id !== workout?.id).map(w => w.id)

  // Drawings and last time's weights are extras: if either fails, the workout still works.
  const [sets, drawings, history] = await Promise.all([
    workout ? loadSets(db, workout.id) : [],
    db.from('exercise_repdb_content').select('exercise_id, start_image, finish_image').in('exercise_id', ids)
      .returns<{ exercise_id: string; start_image: string; finish_image: string | null }[]>(),
    db.from('session_sets').select('exercise_id, set_number, reps, weight_kg').in('session_id', earlier).in('exercise_id', ids)
      .order('logged_at').returns<LoggedSet[]>(),
  ])

  return (
    <Screen>
      <WorkoutFlow
        slot={slot}
        name={session.name}
        minutes={sessionMinutes({ name: session.name, exercises: items.map(i => i.item) })}
        atHome={ctx?.place === 'home_dumbbells'}
        workoutId={workout?.id ?? null}
        completed={Boolean(workout?.completed_at)}
        items={items}
        savedSets={sets}
        last={Object.fromEntries((history.data ?? []).map(s => [s.exercise_id, s]))}
        drawings={Object.fromEntries(
          (drawings.data ?? []).map((d): [string, Drawing] => [
            d.exercise_id,
            { start: IMAGES + d.start_image, finish: d.finish_image && IMAGES + d.finish_image },
          ])
        )}
      />
    </Screen>
  )
}
