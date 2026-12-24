import { NextResponse } from 'next/server'
import { handle, problem } from '@/lib/workouts/api'
import { loadProgram } from '@/lib/workouts/load'
import { parseSlot, plannedSession } from '@/lib/workouts/session'

/** Starts a planned session, or carries on if it was already started. */
export async function POST(request: Request) {
  return handle(request, async (db, userId, body) => {
    const slot = parseSlot(body.week, body.position)
    const loaded = await loadProgram(db)
    const session = slot && loaded && plannedSession(loaded.program.plan, slot)
    if (!session) return problem('That session isn’t in your plan.', 404)

    const { error } = await db.from('workout_sessions').upsert(
      { user_id: userId, program_id: loaded.program.id, ...slot, routine_name: session.name },
      { onConflict: 'user_id,program_id,week,position', ignoreDuplicates: true }
    )
    if (error) throw new Error(error.code)
    return NextResponse.json({ ok: true })
  })
}
