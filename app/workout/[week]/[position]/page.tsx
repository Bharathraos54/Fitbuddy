import { notFound, redirect } from 'next/navigation'
import Screen from '@/components/Screen'
import type { Drawing } from '@/components/workout/ExerciseGuide'
import WorkoutFlow from '@/components/workout/WorkoutFlow'
import { sessionMinutes } from '@/lib/plans/engine'
import { createClient } from '@/lib/supabase-server'
import { loadContext, loadEarlierPlans, loadPast, loadProgram, loadSets } from '@/lib/workouts/load'
import { joinPast } from '@/lib/workouts/progression'
import { findWorkout, parseSlot, plannedSession, workoutItems } from '@/lib/workouts/session'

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
  // Going back to an old workout shows what was known then, not what came after.
  const doneAt = workout?.completed_at
  const others = workouts.filter(w => w.id !== workout?.id && w.completed_at)
  const earlier = doneAt ? others.filter(w => Date.parse(w.completed_at!) < Date.parse(doneAt)) : others

  // Drawings are an extra: if they fail, the workout still works.
  const mayGoUp = ctx !== null && !ctx.restrictions.gentle
  const [sets, drawings, past, before] = await Promise.all([
    workout ? loadSets(db, workout.id) : [],
    db.from('exercise_repdb_content').select('exercise_id, start_image, finish_image').in('exercise_id', ids)
      .returns<{ exercise_id: string; start_image: string; finish_image: string | null }[]>(),
    loadPast(db, program, earlier, ctx),
    mayGoUp ? loadEarlierPlans(db, program) : {},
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
        past={joinPast(past, before)}
        mayGoUp={mayGoUp}
        experienced={ctx?.experienced ?? false}
        now={doneAt ?? new Date().toISOString()}
        isLatest={earlier.length === others.length}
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
