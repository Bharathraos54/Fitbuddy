import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export const problem = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Signs the request in, reads its JSON, and turns surprises into one plain message. */
export async function handle(
  request: Request,
  work: (db: Awaited<ReturnType<typeof createClient>>, userId: string, body: Record<string, unknown>) => Promise<NextResponse>
): Promise<NextResponse> {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return problem('Please sign in again.', 401)
  const body: unknown = await request.json().catch(() => null)
  try {
    return await work(db, user.id, typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {})
  } catch (err) {
    console.error('Workout request failed:', err instanceof Error ? err.message : 'unknown')
    return problem('That didn’t save. Please try again.', 500)
  }
}

export const NOT_OPEN = 'This workout is finished or belongs to an older plan.'
