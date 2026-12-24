import { mkdirSync, writeFileSync } from 'node:fs'
import { getExercise } from '../../lib/exercises/library.ts'
import { REASONS } from '../../lib/exercises/reasons.ts'
import { aiTask } from '../../lib/plans/ai.ts'
import { contextOf, type Written } from '../../lib/plans/ai-shared.ts'
import { personOf } from '../../lib/plans/ai-split.ts'
import { buildSplitPlan } from '../../lib/plans/splits.ts'
import { writeWithClaude } from '../../lib/plans/ai-client.ts'
import { buildPlan, isSplit, sessionMinutes } from '../../lib/plans/engine.ts'
import type { Plan, PlannedExercise } from '../../lib/safety/plan-rules.ts'
import { EXPERIENCED_PROFILES, PROFILES } from './profiles.ts'

// Runs named profiles through the real AI, once each. This costs money.
// node --env-file=.env.local evals/beginner-plans/run.ts nervous-first home-basics

/** Claude Opus 5.6, US dollars per million tokens. */
const PRICE = { input: 4, output: 20 }

function line(x: PlannedExercise): string {
  const e = getExercise(x.exerciseId)!
  const why = x.reason ? ` | ${REASONS[x.reason].text}` : ''
  return `    ${e.name}: ${x.sets} x ${x.target.min}-${x.target.max} ${e.measure}${why}`
}

/** One of each session, as done in weeks 2 to 4. */
function show(plan: Plan): string {
  const sessions = new Map(plan.weeks.slice(1).flatMap(w => w.sessions).map(s => [s.name, s]))
  return [...sessions.values()]
    .map(s => [`  ${s.name} (${sessionMinutes(s)} min)`, ...s.exercises.map(line)].join('\n'))
    .join('\n')
}

type Answer = { text: string; problems: string[]; stop: string | null; input: number; output: number }

const ids = process.argv.slice(2)
const profiles = [...PROFILES, ...EXPERIENCED_PROFILES].filter(p => ids.includes(p.id))
if (ids.length === 0 || profiles.length !== ids.length) throw new Error('Name the profiles to run, by id.')

// Side by side, to save time. Output is printed in order at the end.
const results = await Promise.all(profiles.map(async ({ id, who, input }) => {
  const answers: Answer[] = []
  const start = Date.now()
  let error = ''
  let written: Written | null = null
  try {
    written = await writeWithClaude(input, r => {
      const text = r.content.findLast(b => b.type === 'text')?.text ?? ''
      const read = aiTask(input).read(text)
      answers.push({
        text,
        problems: read.ok ? [] : read.problems,
        stop: r.stop_reason,
        input: r.usage.input_tokens,
        output: r.usage.output_tokens,
      })
    })
  } catch (err) {
    error = err instanceof Error ? err.message : String(err)
  }
  const seconds = (Date.now() - start) / 1000
  const cost = answers.reduce((sum, a) => sum + (a.input * PRICE.input + a.output * PRICE.output) / 1e6, 0)
  // Against our standard version of the split the AI chose, so we compare like with like.
  const type = written?.type ?? input.type
  const ctx = contextOf(input)
  const standard = isSplit(type) ? buildSplitPlan(type, ctx, personOf(input))! : buildPlan(type, ctx, input.size === 'higher')!
  return { id, who, seconds, cost, error, answers, type, plan: written?.plan ?? null, standard }
}))

for (const { id, who, seconds, cost, error, answers, type, plan, standard } of results) {
  console.log(`\n=== ${id}: ${who}`)
  console.log(`${plan ? 'PASSED' : 'FELL BACK'}, ${answers.length} answers, ${type}, ${seconds.toFixed(1)} s, $${cost.toFixed(3)} ${error}`)
  for (const a of answers) console.log(`  ${a.input} tokens in, ${a.output} out, ${a.stop}. ${a.problems.join(' ')}`)
  console.log(`AI\n${plan ? show(plan) : '  none'}\nSTANDARD\n${show(standard)}`)
}

const folder = new URL('./results/', import.meta.url)
mkdirSync(folder, { recursive: true })
const name = new Date().toISOString().slice(0, 16).replace(':', '')
writeFileSync(new URL(`${name}.json`, folder), JSON.stringify(results, null, 2))
