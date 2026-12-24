import { NextResponse } from 'next/server'
import { parseSave } from '@/lib/plans/draft'
import { createClient } from '@/lib/supabase-server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in to save your plan.' }, { status: 401 })

  const input = parseSave(await request.json().catch(() => null))
  if (!input) {
    return NextResponse.json({ error: 'This plan could not be checked. Please build it again.' }, { status: 400 })
  }

  const { data: id, error } = await supabase.rpc('save_program', { input })
  if (error) {
    // The code only: the full error can repeat what was being saved.
    console.error('save_program failed:', error.code)
    return NextResponse.json({ error: 'We could not save your plan. Please try again.' }, { status: 500 })
  }
  return NextResponse.json({ id })
}
