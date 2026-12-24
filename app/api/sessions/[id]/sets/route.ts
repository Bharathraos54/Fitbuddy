import { NextResponse } from 'next/server'
import { getExercise } from '@/lib/exercises/library'
import { handle, NOT_OPEN, problem } from '@/lib/workouts/api'
import { loadOpenWorkout } from '@/lib/workouts/load'
import { parseSet } from '@/lib/workouts/session'

type Params = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Params) {
  const { id } = await params
  return handle(request, async (db, _userId, body) => {
    const open = await loadOpenWorkout(db, id)
    if (!open) return problem(NOT_OPEN, 409)
    const set = parseSet(body, open.items)
    if (!set) return problem('That set doesn’t match your session.', 400)

    const { name, measure } = getExercise(set.exerciseId)!
    const { error } = await db.from('session_sets').upsert(
      {
        session_id: id,
        exercise_id: set.exerciseId,
        exercise_name: name,
        measure,
        set_number: set.setNumber,
        reps: set.amount,
        weight_kg: set.weightKg,
      },
      { onConflict: 'session_id,exercise_id,set_number' }
    )
    if (error) throw new Error(error.code)
    return NextResponse.json({ ok: true })
  })
}

export async function DELETE(request: Request, { params }: Params) {
  const { id } = await params
  return handle(request, async (db, _userId, body) => {
    if (typeof body.exerciseId !== 'string' || !Number.isInteger(body.setNumber)) return problem('Which set?', 400)
    if (!(await loadOpenWorkout(db, id))) return problem(NOT_OPEN, 409)
    const { error } = await db
      .from('session_sets')
      .delete()
      .eq('session_id', id)
      .eq('exercise_id', body.exerciseId)
      .eq('set_number', body.setNumber as number)
    if (error) throw new Error(error.code)
    return NextResponse.json({ ok: true })
  })
}
