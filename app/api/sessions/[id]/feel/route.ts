import { NextResponse } from 'next/server'
import { oneOf } from '@/lib/plans/answers'
import { handle, NOT_OPEN, problem } from '@/lib/workouts/api'
import { loadOpenWorkout, loadSets } from '@/lib/workouts/load'
import { FEELS } from '@/lib/workouts/progression'

/** "How did that feel?", once every planned set of an exercise is logged. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return handle(request, async (db, _userId, body) => {
    if (!oneOf(FEELS, body.feel)) return problem('Choose easy, just right or hard.', 400)
    const open = await loadOpenWorkout(db, id)
    if (!open) return problem(NOT_OPEN, 409)
    const item = open.items.find(i => i.item.exerciseId === body.exerciseId)?.item
    if (!item) return problem('That exercise isn’t in this session.', 400)
    const logged = (await loadSets(db, id)).filter(s => s.exercise_id === item.exerciseId)
    if (logged.length < item.sets) return problem('Log all your sets first.', 409)

    const { error } = await db.from('session_sets').update({ feel: body.feel }).eq('session_id', id).eq('exercise_id', item.exerciseId)
    if (error) throw new Error(error.code)
    return NextResponse.json({ ok: true })
  })
}
