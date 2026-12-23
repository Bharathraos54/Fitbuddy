'use client'

import { useEffect, useState, useRef } from 'react'
import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'
import { useParams, useRouter } from 'next/navigation'

type Exercise = { id: string; exercise_name: string; default_sets: number; default_reps: number; default_weight_kg: number }
type Routine = { id: string; name: string; routine_exercises: Exercise[] }
type LoggedSet = { id: string; exercise_name: string; set_number: number; reps: number; weight_kg: number }

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [routine, setRoutine] = useState<Routine | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [loggedSets, setLoggedSets] = useState<LoggedSet[]>([])
  const [loading, setLoading] = useState(true)
  const [completing, setCompleting] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Input state per exercise
  const [inputs, setInputs] = useState<Record<string, { reps: number; weight_kg: number }>>({})

  // Guards against creating a second session when React runs the effect twice in dev
  const startedRef = useRef(false)
  // Sets per exercise counted on tap, so quick repeat taps get distinct set numbers
  const setCountsRef = useRef<Record<string, number>>({})

  useEffect(() => {
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000)
    if (!startedRef.current) {
      startedRef.current = true
      initSession()
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }

    async function initSession() {
      // Fetch routine
      const res = await fetch(`/api/routines/${id}`)
      if (!res.ok) { router.push('/workouts'); return }
      const r: Routine = await res.json()
      setRoutine(r)

      // Pre-fill inputs from defaults
      const defaults: Record<string, { reps: number; weight_kg: number }> = {}
      r.routine_exercises.forEach((ex) => {
        defaults[ex.id] = { reps: ex.default_reps, weight_kg: ex.default_weight_kg }
      })
      setInputs(defaults)

      // Create session
      const sessionRes = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ routine_id: r.id, routine_name: r.name }),
      })
      const session = await sessionRes.json()
      setSessionId(session.id)
      setLoading(false)
    }
  }, [id, router])

  async function logSet(exercise: Exercise) {
    if (!sessionId) return
    const input = inputs[exercise.id]
    const setNumber = (setCountsRef.current[exercise.id] ?? 0) + 1
    setCountsRef.current[exercise.id] = setNumber

    const res = await fetch(`/api/sessions/${sessionId}/sets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exercise_name: exercise.exercise_name,
        set_number: setNumber,
        reps: input.reps,
        weight_kg: input.weight_kg,
      }),
    })
    const newSet = await res.json()
    setLoggedSets((prev) => [...prev, newSet])
  }

  async function completeSession() {
    if (!sessionId) return
    setCompleting(true)
    if (timerRef.current) clearInterval(timerRef.current)
    await fetch(`/api/sessions/${sessionId}/complete`, { method: 'POST' })
    router.push('/plan')
  }

  function formatTime(s: number) {
    const m = Math.floor(s / 60).toString().padStart(2, '0')
    const sec = (s % 60).toString().padStart(2, '0')
    return `${m}:${sec}`
  }

  if (loading) return <Screen><p className="pt-16 text-center text-muted">Starting your session…</p></Screen>
  if (!routine) return null

  return (
    <Screen>
      {/* Header */}
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between border-b border-line bg-paper px-5 py-4">
        <div>
          <h1 className={`${HEADING} text-xl`}>{routine.name}</h1>
          <p className="text-sm text-muted">{formatTime(elapsed)}</p>
        </div>
        <span className="text-sm text-muted">{loggedSets.length} {loggedSets.length === 1 ? 'set' : 'sets'} logged</span>
      </div>

      <div className="flex-1 space-y-4 py-5">
        {routine.routine_exercises.map((exercise) => {
          const setsForThis = loggedSets
            .filter((s) => s.exercise_name === exercise.exercise_name)
            .sort((a, b) => a.set_number - b.set_number)
          const input = inputs[exercise.id] ?? { reps: exercise.default_reps, weight_kg: exercise.default_weight_kg }

          return (
            <div key={exercise.id} className="space-y-3 rounded-2xl border border-line bg-white p-4">
              {/* Exercise header */}
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{exercise.exercise_name}</h2>
                <span className="text-sm text-muted">{setsForThis.length} / {exercise.default_sets} sets</span>
              </div>

              {/* Logged sets */}
              {setsForThis.length > 0 && (
                <div className="space-y-1">
                  {setsForThis.map((s) => (
                    <div key={s.id} className="flex items-center gap-3 rounded-lg bg-paper px-3 py-1.5 text-sm">
                      <span className="font-semibold">Set {s.set_number}</span>
                      <span className="text-muted">{s.reps} reps</span>
                      {s.weight_kg > 0 && <span className="text-muted">@ {s.weight_kg}kg</span>}
                      <span className="ml-auto text-green-700">✓</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Input row */}
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-muted">Reps</label>
                  <input
                    type="number"
                    min="1"
                    value={input.reps}
                    onChange={(e) => setInputs((prev) => ({ ...prev, [exercise.id]: { ...input, reps: parseInt(e.target.value) || 0 } }))}
                    className="min-h-12 w-full rounded-xl border border-line bg-white px-3 text-center text-lg font-semibold focus:outline-3 focus:outline-blue-600"
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-muted">Weight (kg)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={input.weight_kg}
                    onChange={(e) => setInputs((prev) => ({ ...prev, [exercise.id]: { ...input, weight_kg: parseFloat(e.target.value) || 0 } }))}
                    className="min-h-12 w-full rounded-xl border border-line bg-white px-3 text-center text-lg font-semibold focus:outline-3 focus:outline-blue-600"
                  />
                </div>
                <div className="pt-5">
                  <button
                    onClick={() => logSet(exercise)}
                    className="min-h-12 rounded-xl bg-ink px-4 font-semibold text-white"
                  >
                    + Set
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Complete button */}
      <div className="sticky bottom-0 -mx-5 border-t border-line bg-paper px-5 pt-3 pb-5">
        <button
          onClick={completeSession}
          disabled={completing || loggedSets.length === 0}
          className={PRIMARY_BUTTON}
        >
          {completing ? 'Saving…' : `Finish workout (${loggedSets.length} ${loggedSets.length === 1 ? 'set' : 'sets'})`}
        </button>
      </div>
    </Screen>
  )
}
