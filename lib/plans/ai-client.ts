import Anthropic from '@anthropic-ai/sdk'
import { aiTask, writePlan, type PlanInput } from './ai.ts'
import type { Written } from './ai-shared.ts'

/** People are waiting. Past this, retry included, they get the standard plan. */
const TIMEOUT_MS = 25_000

/** Server only. Null or a throw both mean "use the standard plan". */
export async function writeWithClaude(
  input: PlanInput,
  /** For evals: see each raw answer and what it cost. */
  onAnswer?: (response: Anthropic.Message) => void
): Promise<Written | null> {
  const { system, user, schema } = aiTask(input)
  const client = new Anthropic()
  const deadline = Date.now() + TIMEOUT_MS
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: user }]

  return writePlan(input, async retry => {
    if (retry) messages.push({ role: 'user', content: retry })
    const timeout = deadline - Date.now()
    if (timeout <= 0) return null

    const response = await client.messages.create(
      {
        model: 'claude-opus-5-6',
        max_tokens: 8000,
        system,
        output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
        messages,
      },
      { timeout, maxRetries: 0 }
    )
    onAnswer?.(response)
    // Covers refusals, cut-off answers and answers that never matched the schema.
    if (response.stop_reason !== 'end_turn') return null
    // Sent back unchanged if we ask again.
    messages.push({ role: 'assistant', content: response.content })
    return response.content.findLast(block => block.type === 'text')?.text ?? null
  })
}
