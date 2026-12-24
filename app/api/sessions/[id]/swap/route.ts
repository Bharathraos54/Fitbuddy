import { NextResponse } from 'next/server'
import { handle, NOT_OPEN, problem } from '@/lib/workouts/api'
import { loadOpenWorkout, loadSets } from '@/lib/workouts/load'

/** Swaps one exercise for this session only. Only swaps the safety rules offer are accepted. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return handle(request, async (db, _userId, body) => {
    const open = await loadOpenWorkout(db, id)
    if (!open) return problem(NOT_OPEN, 409)
    const entry = open.items.find(i => i.plannedId === body.plannedId)
    const to = entry?.options.find(o => o.id === body.toId)
    if (!entry || !to) return problem('That swap isn’t available for you.', 400)
    const sets = await loadSets(db, id)
    if (sets.some(s => s.exercise_id === entry.item.exerciseId)) {
      return problem('You’ve logged a set of this. Undo it to swap.', 409)
    }

    const swaps = { ...open.workout.swaps, [entry.plannedId]: to.id }
    if (to.id === entry.plannedId) delete swaps[entry.plannedId]
    const { error } = await db.from('workout_sessions').update({ swaps }).eq('id', id)
    if (error) throw new Error(error.code)
    return NextResponse.json({ ok: true })
  })
}
