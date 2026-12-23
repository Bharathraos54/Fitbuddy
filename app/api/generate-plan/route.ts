import { NextResponse } from 'next/server'
import { pickWithClaude } from '@/lib/plans/ai-client'
import type { PickInput } from '@/lib/plans/ai'
import { parseAnswers } from '@/lib/plans/answers'
import { createDraft } from '@/lib/plans/draft'
import { createClient } from '@/lib/supabase-server'

export const maxDuration = 30

// Open to signed-out visitors, so people see their plan before making an account.
// Nothing is saved here. The health answers are used once, in memory, and never logged.
export async function POST(request: Request) {
  const answers = parseAnswers(await request.json().catch(() => null))
  if (!answers) {
    return NextResponse.json({ error: 'Some answers were missing. Please check them and try again.' }, { status: 400 })
  }
  return NextResponse.json(await createDraft(answers, pickWithinCap))
}

/** Null means "use the template": AI not switched on, no key, or the daily cap is reached. */
async function pickWithinCap(input: PickInput) {
  if (process.env.AI_PLANS !== 'on' || !process.env.ANTHROPIC_API_KEY) return null
  const supabase = await createClient()
  const { data: allowed } = await supabase.rpc('claim_ai_plan')
  return allowed === true ? pickWithClaude(input) : null
}
