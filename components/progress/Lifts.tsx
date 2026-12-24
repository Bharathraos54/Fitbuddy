import { getExercise } from '@/lib/exercises/library'
import type { Exercise } from '@/lib/exercises/types'
import { inEachHand } from '@/lib/workouts/dose'
import { lowestAmount, workingKg, type Past } from '@/lib/workouts/progression'

/** Where each exercise started and where it is now, from the lightest set of the first and latest session. */
export default function Lifts({ past }: { past: Record<string, Past[]> }) {
  const all = Object.entries(past).flatMap(([id, sessions]) => {
    const e = getExercise(id)
    return e ? [{ e, sessions }] : []
  })
  const weights = all.filter(l => l.e.load.kind === 'weight')
  const others = all.filter(l => l.e.load.kind !== 'weight')
  return (
    <>
      {weights.length > 0 && <List title="Your weights" lifts={weights} value={workingKg} unit={e => `kg${inEachHand(e)}`} />}
      {others.length > 0 && <List title="Your other exercises" lifts={others} value={lowestAmount} unit={e => `${e.measure}${e.perSide ? ' each side' : ''}`} />}
    </>
  )
}

type Lift = { e: Exercise; sessions: Past[] }

function List({ title, lifts, value, unit }: { title: string; lifts: Lift[]; value: (p: Past) => number; unit: (e: Exercise) => string }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-4">
        {lifts.map(({ e, sessions }) => {
          const [start, now] = [value(sessions.at(-1)!), value(sessions[0])]
          return (
            <li key={e.id}>
              <details className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-semibold">{e.name}</span>
                <span className="text-sm text-muted">{sessions.length === 1 ? 'Done once' : `Done ${sessions.length} times`} <span aria-hidden className="inline-block transition-transform group-open:rotate-180">▾</span></span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">
                  {start === now ? now : <>{start} <span aria-hidden>→</span><span className="sr-only">to</span> {now}</>}
                </span>
                <span className="text-sm text-muted">{unit(e)}</span>
              </span>
              </summary>
              <SessionList e={e} sessions={sessions} />
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Every session of one exercise, newest first, so week-by-week progress is easy to see. */
function SessionList({ e, sessions }: Lift) {
  return (
    <ol className="space-y-1 pb-3 text-sm">
      {sessions.map(p => (
        <li key={p.at} className="flex justify-between gap-3 rounded-lg bg-paper px-3 py-2">
          <span className="flex-none text-muted"><Day at={p.at} /></span>
          <span className="text-right">{summary(e, p)}</span>
        </li>
      ))}
    </ol>
  )
}

const day = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' })
const Day = ({ at }: { at: string }) => <time dateTime={at}>{day(at)}</time>

/** "20 kg × 12, 12, 10", with each weight once when it changed between sets. */
function summary(e: Exercise, { sets }: Past): string {
  if (e.load.kind !== 'weight') return `${sets.map(s => s.reps).join(', ')} ${e.measure}`
  const groups: { kg: number; reps: number[] }[] = []
  for (const s of sets) {
    const open = groups.at(-1)
    if (open?.kg === s.weight_kg) open.reps.push(s.reps)
    else groups.push({ kg: s.weight_kg, reps: [s.reps] })
  }
  return groups.map(g => `${g.kg} kg × ${g.reps.join(', ')}`).join('; ')
}
