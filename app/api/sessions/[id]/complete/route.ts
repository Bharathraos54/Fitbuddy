import { NextResponse } from 'next/server'
import { handle, NOT_OPEN, problem } from '@/lib/workouts/api'
import { loadOpenWorkout, loadSets } from '@/lib/workouts/load'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return handle(request, async db => {
    if (!(await loadOpenWorkout(db, id))) return problem(NOT_OPEN, 409)
    if ((await loadSets(db, id)).length === 0) return problem('Log at least one set before you finish.', 400)
    const { error } = await db.from('workout_sessions').update({ completed_at: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.code)
    return NextResponse.json({ ok: true })
  })
}
