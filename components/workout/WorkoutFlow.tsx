'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { HEADING, PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'
import { getExercise } from '@/lib/exercises/library'
import { STOP_MESSAGE } from '@/lib/safety/screening'
import { dose } from '@/lib/workouts/dose'
import type { LoggedSet, Slot, SwapOption, WorkoutItem } from '@/lib/workouts/session'
import { Cues, Drawings, MoreHelp, Video, type Drawing } from './ExerciseGuide'
import SetLogger, { describeSet } from './SetLogger'

const SWAP_TEXT: Record<SwapOption['kind'], string> = {
  planned: 'Go back to',
  easier: 'Too hard? Try',
  harder: 'Too easy? Try',
  busy: 'Equipment busy? Try',
}

type Props = {
  slot: Slot
  name: string
  minutes: number
  atHome: boolean
  /** Null until they press Start. */
  workoutId: string | null
  completed: boolean
  items: WorkoutItem[]
  savedSets: LoggedSet[]
  last: Record<string, LoggedSet>
  drawings: Record<string, Drawing>
}

export default function WorkoutFlow({ slot, name, minutes, atHome, workoutId, completed, items, savedSets, last, drawings }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  // The open exercise is in the address, so the phone's back button goes to the list, not out of the workout.
  const index = Number(useSearchParams().get('exercise')) - 1
  const entry = items[index]
  const [sets, setSets] = useState(savedSets)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshing, startRefresh] = useTransition()
  const busy = saving || refreshing

  const setsFor = (i: WorkoutItem) => sets.filter(s => s.exercise_id === i.item.exerciseId)
  const isDone = (i: WorkoutItem) => setsFor(i).length >= i.item.sets
  const doneCount = items.filter(isDone).length

  function open(i: number | null) {
    setError('')
    window.history.pushState(null, '', i === null ? pathname : `?exercise=${i + 1}`)
    window.scrollTo(0, 0)
  }

  /** True once it is saved. Nothing on screen says "saved" before that. */
  async function send(method: 'POST' | 'DELETE', path: string, body: object): Promise<boolean> {
    setError('')
    setSaving(true)
    try {
      const res = await fetch(`/api/sessions${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) return true
      const reply = await res.json().catch(() => null)
      setError(reply?.error ?? 'That didn’t save. Please try again.')
    } catch {
      setError('No connection, so that didn’t save. Please try again.')
    } finally {
      setSaving(false)
    }
    return false
  }

  async function start() {
    if (await send('POST', '', slot)) startRefresh(() => router.refresh())
  }
  async function log(set: LoggedSet) {
    const body = { exerciseId: set.exercise_id, setNumber: set.set_number, amount: set.reps, weightKg: set.weight_kg }
    if (await send('POST', `/${workoutId}/sets`, body)) setSets(all => [...all, set])
  }
  async function undo(set: LoggedSet) {
    const body = { exerciseId: set.exercise_id, setNumber: set.set_number }
    if (await send('DELETE', `/${workoutId}/sets`, body)) setSets(all => all.filter(s => s.exercise_id !== set.exercise_id || s.set_number !== set.set_number))
  }
  async function swap(plannedId: string, toId: string) {
    if (await send('POST', `/${workoutId}/swap`, { plannedId, toId })) startRefresh(() => router.refresh())
  }
  async function finish() {
    if (await send('POST', `/${workoutId}/complete`, {})) {
      open(null)
      startRefresh(() => router.refresh())
    }
  }

  const alert = error && <p role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm font-semibold text-accent-ink">{error}</p>
  const back = 'flex min-h-11 items-center font-semibold text-accent'

  if (entry) {
    const exercise = getExercise(entry.item.exerciseId)!
    const logged = setsFor(entry)
    const nextIndex = items.findIndex((i, n) => n !== index && !isDone(i))
    return (
      <>
        <header className="flex items-center justify-between pt-4 pb-3">
          <button type="button" onClick={() => open(null)} className={back}>← {name}</button>
          <span className="text-sm text-muted">{index + 1} of {items.length}</span>
        </header>
        <main key={exercise.id} className="flex-1 space-y-5 pt-1 pb-8">
          <div>
            <h1 className={`${HEADING} text-2xl`}>{exercise.name}</h1>
            <p className="mt-1">{dose(entry.item, exercise)}</p>
            <p className="text-sm text-muted">{exercise.equipment}</p>
          </div>
          <Drawings exercise={exercise} drawing={drawings[exercise.id]} />
          <Cues exercise={exercise} />
          {alert}
          {workoutId && !completed && (
            <>
              <SetLogger exercise={exercise} item={entry.item} sets={logged} last={last[exercise.id]} busy={busy} onLog={log} onUndo={undo} />
              {isDone(entry) &&
                (nextIndex >= 0 ? (
                  <button type="button" onClick={() => open(nextIndex)} className={PRIMARY_BUTTON}>
                    Next: {getExercise(items[nextIndex].item.exerciseId)!.name}
                  </button>
                ) : (
                  <button type="button" disabled={busy} onClick={finish} className={PRIMARY_BUTTON}>Finish workout</button>
                ))}
              {logged.length === 0 && entry.options.length > 0 && (
                <section aria-label="Swap this exercise" className="space-y-2">
                  <h2 className="font-semibold">Swap it, just for today</h2>
                  {entry.options.map(o => (
                    <button key={o.id} type="button" disabled={busy} onClick={() => swap(entry.plannedId, o.id)} className="min-h-13 w-full rounded-2xl border border-line bg-white px-4 py-2 text-left disabled:opacity-40">
                      <span className="text-sm text-muted">{SWAP_TEXT[o.kind]}</span>{' '}
                      <span className="font-semibold">{o.name}</span>
                    </button>
                  ))}
                </section>
              )}
            </>
          )}
          <Video exercise={exercise} />
          <MoreHelp exercise={exercise} />
          <p className="text-sm text-muted">{STOP_MESSAGE}</p>
        </main>
      </>
    )
  }

  const firstOpen = items.findIndex(i => !isDone(i))
  return (
    <>
      <header className="flex items-center justify-between pt-4 pb-3">
        <Link href="/plan" className={back}>← My plan</Link>
        <span className="text-sm text-muted">Week {slot.week}</span>
      </header>
      <main className="flex-1 space-y-5 pt-1 pb-8">
        <div>
          <h1 className={`${HEADING} text-2xl`}>{completed ? 'Workout done' : name}</h1>
          <p className="mt-1 text-sm text-muted">
            {completed
              ? `${name}: ${sets.length} ${sets.length === 1 ? 'set' : 'sets'} logged. Nice work.`
              : workoutId
                ? `${doneCount} of ${items.length} exercises done`
                : `${items.length} exercises · about ${minutes} minutes, with a warm-up`}
          </p>
        </div>

        {!completed && (
          <section className="rounded-2xl bg-accent-soft p-4 text-sm text-accent-ink">
            <h2 className="font-semibold">Warm up first</h2>
            <p className="mt-1">
              {atHome ? 'Walk briskly or march on the spot' : 'Walk or cycle gently'} for 5 minutes. Then do one easy, lighter set of your first exercise.
            </p>
          </section>
        )}

        <ol className="divide-y divide-line rounded-2xl border border-line bg-white px-4">
          {items.map((i, n) => {
            const e = getExercise(i.item.exerciseId)!
            const logged = setsFor(i)
            return (
              <li key={i.plannedId}>
                <button type="button" onClick={() => open(n)} className="flex min-h-16 w-full items-center justify-between gap-3 py-3 text-left">
                  <span>
                    <span className="block font-semibold">{e.name}</span>
                    <span className="text-sm text-muted">{completed && logged.length > 0 ? logged.map(s => describeSet(s, e)).join(', ') : dose(i.item, e)}</span>
                  </span>
                  <span className={`flex-none text-sm font-semibold ${isDone(i) ? 'text-green-800' : 'text-accent'}`}>
                    {isDone(i) ? '✓ Done' : logged.length > 0 ? `${logged.length} of ${i.item.sets}` : completed ? 'Skipped' : 'How to'}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        {alert}
        {completed ? (
          <Link href="/plan" className={PRIMARY_BUTTON}>Back to my plan</Link>
        ) : !workoutId ? (
          <button type="button" disabled={busy} onClick={start} className={PRIMARY_BUTTON}>{busy ? 'Starting…' : 'Start workout'}</button>
        ) : (
          <>
            {firstOpen >= 0 && (
              <button type="button" onClick={() => open(firstOpen)} className={PRIMARY_BUTTON}>
                {sets.length === 0 ? 'Go to first exercise' : 'Next exercise'}
              </button>
            )}
            {sets.length > 0 && (
              <button type="button" disabled={busy} onClick={finish} className={firstOpen < 0 ? PRIMARY_BUTTON : TEXT_BUTTON}>
                {firstOpen < 0 ? 'Finish workout' : 'Finish early'}
              </button>
            )}
          </>
        )}
        <p className="text-sm text-muted">{STOP_MESSAGE}</p>
      </main>
    </>
  )
}
