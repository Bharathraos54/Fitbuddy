import Anthropic from '@anthropic-ai/sdk'
import { askedSlots, parsePicks, picksSchema, SYSTEM_PROMPT, userPrompt, type PickInput } from './ai.ts'
import type { Picks } from './engine.ts'

/** People are waiting. Past this, they get the template plan. */
const TIMEOUT_MS = 15_000

const NO_LIMITS = { gentle: false, avoidStress: [], avoidLyingFlat: false, avoidStaticHolds: false }

/** Server only. Null or a throw both mean "use the template". */
export async function pickWithClaude(input: PickInput): Promise<Picks | null> {
  // Safe to assume no limits: createDraft never calls this for anyone who has them.
  const ctx = { place: input.place, level: input.level, daysPerWeek: input.days, restrictions: NO_LIMITS }
  const asked = askedSlots(ctx)
  if (!asked) return null

  const response = await new Anthropic().messages.create(
    {
      model: 'claude-opus-5-6',
      max_tokens: 4000,
      system: SYSTEM_PROMPT,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: picksSchema(asked) } },
      messages: [{ role: 'user', content: userPrompt(input, asked) }],
    },
    { timeout: TIMEOUT_MS, maxRetries: 0 }
  )
  // Covers refusals, cut-off answers and answers that never matched the schema.
  if (response.stop_reason !== 'end_turn') return null
  const text = response.content.findLast(block => block.type === 'text')?.text
  return text ? parsePicks(text, ctx) : null
}
