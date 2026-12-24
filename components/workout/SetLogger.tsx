'use client'

import { useState } from 'react'
import { PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'
import type { Exercise } from '@/lib/exercises/types'
import type { PlannedExercise } from '@/lib/safety/plan-rules'
import { inEachHand } from '@/lib/workouts/dose'
import type { NextStep } from '@/lib/workouts/progression'
import type { LoggedSet } from '@/lib/workouts/session'

const UNITS = { reps: ['rep', 'reps'], seconds: ['second', 'seconds'], minutes: ['minute', 'minutes'] } as const

export function describeSet(set: LoggedSet, e: Exercise): string {
  const [one, many] = UNITS[e.measure]
  const weight = set.weight_kg > 0 ? ` at ${set.weight_kg} kg${inEachHand(e)}` : ''
  return `${set.reps} ${set.reps === 1 ? one : many}${e.perSide ? ' each side' : ''}${weight}`
}

type Props = {
  exercise: Exercise
  item: PlannedExercise
  sets: LoggedSet[]
  /** What to do today, worked out from the last time they did this exercise on this plan. */
  today: NextStep
  last?: LoggedSet
  busy: boolean
  onLog: (set: LoggedSet) => void
  onUndo: (set: LoggedSet) => void
}

export default function SetLogger({ exercise, item, sets, today, last, busy, onLog, onUndo }: Props) {
  const newest = sets.at(-1)
  const [amount, setAmount] = useState(newest?.reps ?? today.amount)
  const [kg, setKg] = useState(newest?.weight_kg ?? today.kg)
  const { load, measure } = exercise
  const done = sets.length >= item.sets
  const step = measure === 'seconds' ? 5 : 1

  return (
    <section aria-label="Log your sets" className="space-y-3 rounded-2xl border border-line bg-white p-4">
      {sets.length > 0 && (
        <ul className="space-y-1 text-sm">
          {sets.map(s => (
            <li key={s.set_number} className="flex justify-between rounded-lg bg-paper px-3 py-2">
              <span><strong>Set {s.set_number}:</strong> {describeSet(s, exercise)}</span>
              <span aria-label="saved" className="font-semibold text-green-800">✓</span>
            </li>
          ))}
        </ul>
      )}
      {!done && (
        <>
          {last && !newest && (
            <div className={`rounded-xl p-3 text-sm ${today.kind === 'up' ? 'bg-accent-soft text-accent-ink' : 'bg-paper'}`}>
              <p className="font-semibold">{today.kind === 'up' ? 'Ready for more' : `Last time: ${describeSet(last, exercise)}`}</p>
              {today.why && <p className="mt-1">{today.why}</p>}
            </div>
          )}
          {!last && !newest && today.why && <p className="rounded-xl bg-accent-soft p-3 text-sm text-accent-ink">{today.why}</p>}
          <Stepper label={exercise.perSide ? `${cap(measure)} each side` : cap(measure)} value={amount} step={step} min={1} max={600} onChange={setAmount} />
          {load.kind === 'weight' && (
            <Stepper label={`Weight${inEachHand(exercise)} (kg)`} value={kg} step={load.stepKg} min={0} max={300} decimals onChange={setKg} />
          )}
          {load.kind === 'assistance' && (
            <p className="text-sm text-muted">On this machine, more weight means more help. Pick enough help to reach your target.</p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onLog({ exercise_id: exercise.id, set_number: sets.length + 1, reps: amount, weight_kg: load.kind === 'weight' ? kg : 0 })}
            className={PRIMARY_BUTTON}
          >
            {item.sets === 1 ? 'Log it' : `Log set ${sets.length + 1} of ${item.sets}`}
          </button>
          {newest && <p role="status" className="text-center text-sm text-muted">Rest for 60 to 90 seconds, then go again.</p>}
        </>
      )}
      {newest && (
        <button type="button" disabled={busy} onClick={() => onUndo(newest)} className={TEXT_BUTTON}>
          Undo set {newest.set_number}
        </button>
      )}
    </section>
  )
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

function Stepper({ label, value, step, min, max, onChange, decimals = false }: { decimals?: boolean; label: string; value: number; step: number; min: number; max: number; onChange: (n: number) => void }) {
  // What they are typing. Anything that isn't a sensible number goes back to the last one that was.
  const [text, setText] = useState<string | null>(null)
  function type(raw: string) {
    const clean = raw.replace(',', '.').replace(/[^\d.]/g, '')
    setText(clean)
    const n = Number(clean)
    if (clean !== '' && n >= min && n <= max && (decimals || Number.isInteger(n))) onChange(decimals ? Math.round(n * 2) / 2 : n)
  }
  const button = 'size-13 flex-none rounded-2xl border border-line text-2xl font-semibold disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
      <span className="text-sm font-semibold">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={button}>−</button>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={5}
          aria-label={label}
          value={text ?? String(value)}
          onFocus={e => e.target.select()}
          onChange={e => type(e.target.value)}
          onBlur={() => setText(null)}
          className="h-13 w-16 rounded-xl border border-line text-center text-xl font-semibold focus:outline-3 focus:outline-blue-600"
        />
        <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={button}>+</button>
      </span>
    </div>
  )
}
