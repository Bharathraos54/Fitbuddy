'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import AuthForm, { type AuthMode } from '@/components/AuthForm'
import Screen, { HEADING, PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'
import { createClient } from '@/lib/supabase'
import { ABILITY_BANDS, DAYS, type Ability, type Band, type Days, type Experience, type Goal, type Sex } from '@/lib/plans/answers'
import { ADULT_AGE } from '@/lib/plans/body'
import type { Draft, DraftResult } from '@/lib/plans/draft'
import { clearDraft, readDraft, storeDraft } from '@/lib/plans/draft-storage'
import type { PlanType } from '@/lib/plans/engine'
import type { Place } from '@/lib/exercises/types'
import { screen } from '@/lib/safety/screening'
import BodyStep, { EMPTY_BODY, toBody } from './BodyStep'
import Choice from './Choice'
import ExperienceStep from './ExperienceStep'
import PlanStep from './PlanStep'
import SafetyStep, { EMPTY_HEALTH, needsClearance } from './SafetyStep'

const QUESTIONS = ['goal', 'experience', 'ability', 'schedule', 'body', 'safety'] as const
type Step = 'welcome' | (typeof QUESTIONS)[number] | 'stopped' | 'plan' | 'signup'

const TITLES: Record<Step, string> = {
  welcome: 'Your next 4 weeks at the gym, planned and explained.',
  goal: 'What do you want most?',
  experience: 'How much gym have you done?',
  ability: 'What can you do today?',
  schedule: 'When and where will you train?',
  body: 'About you',
  safety: 'A few health questions',
  stopped: 'Please speak to a professional first',
  plan: 'Your 4-week plan',
  signup: 'Save your plan',
}
const GOALS: { id: Goal; label: string; detail: string }[] = [
  { id: 'muscle', label: 'Build muscle', detail: 'Get bigger and stronger, step by step' },
  { id: 'fat', label: 'Lose fat', detail: 'Get leaner while keeping your strength' },
  { id: 'fit', label: 'Get fit and strong', detail: 'Feel healthier and more capable every day' },
]
const TESTS: { id: keyof Ability; label: string }[] = [
  { id: 'pushUps', label: 'Push-ups on your knees, in a row' },
  { id: 'squats', label: 'Bodyweight squats, in a row' },
  { id: 'plank', label: 'Holding a plank' },
]
const PLACE_OPTIONS: { id: Place; label: string; detail: string }[] = [
  { id: 'large_gym', label: 'Large gym', detail: 'Machines, cables, barbells, dumbbells' },
  { id: 'small_gym', label: 'Small gym', detail: 'Dumbbells, a bench, a few machines' },
  { id: 'home_dumbbells', label: 'Home', detail: 'A pair of adjustable dumbbells' },
]

export default function OnboardingFlow(props: { signedIn: boolean; hasPlan: boolean }) {
  const router = useRouter()
  const [signedIn, setSignedIn] = useState(props.signedIn)
  const [hasPlan, setHasPlan] = useState(props.hasPlan)
  const [authMode, setAuthMode] = useState<AuthMode>('signUp')
  const [step, setStep] = useState<Step>('welcome')
  const [goal, setGoal] = useState<Goal>()
  const [experience, setExperience] = useState<Experience>()
  const [sex, setSex] = useState<Sex>('not_said')
  const [ability, setAbility] = useState<Partial<Ability>>({})
  const [days, setDays] = useState<Days>(3)
  const [place, setPlace] = useState<Place>()
  const [bodyForm, setBodyForm] = useState(EMPTY_BODY)
  const [health, setHealth] = useState(EMPTY_HEALTH)
  const [draft, setDraft] = useState<Draft>()
  const [type, setType] = useState<PlanType>('full')
  const [stopped, setStopped] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = useRef<HTMLHeadingElement>(null)

  function go(next: Step) {
    setError('')
    setStep(next)
  }

  // Start each step at the top, and tell screen readers the page changed.
  useEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [step])

  // Back from signing in or confirming an email: carry on with the unsaved plan.
  useEffect(() => {
    const stored = readDraft()
    if (!stored) return
    setDraft(stored.draft)
    setType(stored.type)
    setStep('plan')
  }, [])

  function choose(next: PlanType) {
    setType(next)
    if (draft) storeDraft({ draft, type: next })
  }

  async function build() {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal, experience, sex, ability, days, place, body: toBody(bodyForm), health }),
      })
      const result: DraftResult | { error: string } = await res.json()
      if ('error' in result) setError(result.error)
      else if (result.outcome === 'ok') {
        const first = result.draft.options[0].type
        setDraft(result.draft)
        setType(first)
        storeDraft({ draft: result.draft, type: first })
        setHealth(EMPTY_HEALTH) // Used once, then gone.
        go('plan')
      } else if (result.outcome === 'incomplete') setError(result.messages.join(' '))
      else {
        setStopped(result.messages)
        go('stopped')
      }
    } catch {
      setError('We could not reach FitBuddy. Check your connection and try again.')
    }
    setBusy(false)
  }

  async function save() {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft, type }),
      })
      if (res.ok) {
        clearDraft()
        router.push('/plan')
        return
      }
      setError((await res.json()).error)
    } catch {
      setError('We could not save your plan. Check your connection and try again.')
    }
    setBusy(false)
  }

  // Back to the plan first, so if saving fails they can retry without signing up twice.
  async function authDone(mode: AuthMode) {
    if (mode === 'signIn') {
      // They may already have a plan, so show the "this replaces it" note and let them decide.
      const { data, error } = await createClient().from('programs').select('id').eq('is_active', true).maybeSingle()
      setHasPlan(!!data || !!error)
    }
    setSignedIn(true)
    go('plan')
    if (mode === 'signUp') await save()
  }

  function startAgain() {
    clearDraft()
    setDraft(undefined)
    setHealth(EMPTY_HEALTH)
    go('goal')
  }

  const question = QUESTIONS.indexOf(step as (typeof QUESTIONS)[number])
  const back: Partial<Record<Step, Step>> = {
    goal: 'welcome', experience: 'goal', ability: 'experience', schedule: 'ability', body: 'schedule', safety: 'body', stopped: 'safety', signup: 'plan',
  }
  const screened = screen({ ...health, isAdult: true })
  const next: Partial<Record<Step, { label: string; ready: boolean; run: () => void }>> = {
    welcome: { label: 'Build my plan', ready: true, run: () => go('goal') },
    goal: { label: 'Continue', ready: !!goal, run: () => go('experience') },
    experience: { label: 'Continue', ready: !!experience, run: () => go('ability') },
    ability: { label: 'Continue', ready: TESTS.every(t => ability[t.id] !== undefined), run: () => go('schedule') },
    schedule: { label: 'Continue', ready: !!place, run: () => go('body') },
    body: { label: 'Continue', ready: (toBody(bodyForm)?.age ?? 0) >= ADULT_AGE, run: () => go('safety') },
    safety: {
      label: busy ? 'Building your plan…' : needsClearance(health) && !health.clearedByProfessional ? 'Continue' : 'Show my plan',
      ready: !busy && health.consent && screened.outcome !== 'incomplete',
      run: build,
    },
    plan: signedIn
      ? { label: busy ? 'Saving…' : 'Start this plan', ready: !busy, run: save }
      : { label: 'Save my plan', ready: true, run: () => go('signup') },
  }
  const action = next[step]
  const previous = back[step]

  return (
    <Screen>
      <header className="flex items-center justify-between gap-3 pt-4 pb-3">
        {previous ? (
          <button
            type="button"
            onClick={() => go(previous)}
            disabled={busy}
            aria-label="Back"
            className="size-11 rounded-full border border-line bg-white text-lg focus-visible:outline-3 focus-visible:outline-blue-600"
          >
            ←
          </button>
        ) : (
          <span className="size-11" />
        )}
        <span className={HEADING}>FitBuddy</span>
        <span className="min-w-11 text-right text-xs font-semibold text-muted">
          {question >= 0 && `Step ${question + 1} of ${QUESTIONS.length}`}
        </span>
      </header>
      {question >= 0 && (
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${((question + 1) / QUESTIONS.length) * 100}%` }} />
        </div>
      )}

      <main className="flex-1 space-y-5 pt-5 pb-6">
        <h1 ref={title} tabIndex={-1} className={`${HEADING} ${step === 'welcome' ? 'pt-16 text-4xl leading-tight' : 'text-2xl'}`}>
          {TITLES[step]}
        </h1>

        {step === 'welcome' && (
          <>
            <p className="text-lg text-muted">
              Answer a few quick questions. You’ll get a simple plan that fits what you can do now, with the reason
              for every exercise.
            </p>
            <p className="text-sm text-muted">Free. See your plan before you make an account.</p>
          </>
        )}

        {step === 'goal' && (
          <fieldset className="space-y-3">
            <legend className="sr-only">Your goal</legend>
            {GOALS.map(g => (
              <Choice key={g.id} type="radio" name="goal" checked={goal === g.id} onChange={() => setGoal(g.id)} label={g.label} detail={g.detail} />
            ))}
          </fieldset>
        )}

        {step === 'experience' && <ExperienceStep value={experience} onChange={setExperience} />}

        {step === 'ability' && (
          <>
            <p className="text-muted">A best guess is fine. Starting at zero is fine too: it sets a safe starting point.</p>
            {TESTS.map(t => (
              <fieldset key={t.id}>
                <legend className="mb-2 font-semibold">{t.label}</legend>
                <div className="grid grid-cols-4 gap-2">
                  {ABILITY_BANDS[t.id].map((label, i) => (
                    <Choice
                      key={label}
                      compact
                      type="radio"
                      name={t.id}
                      checked={ability[t.id] === i}
                      onChange={() => setAbility({ ...ability, [t.id]: i as Band })}
                      label={label}
                    />
                  ))}
                </div>
              </fieldset>
            ))}
          </>
        )}

        {step === 'schedule' && (
          <>
            <fieldset>
              <legend className="mb-2 font-semibold">Days a week</legend>
              <div className="grid grid-cols-3 gap-2">
                {DAYS.map(d => (
                  <Choice key={d} compact type="radio" name="days" checked={days === d} onChange={() => setDays(d)} label={`${d} days`} badge={d === 3 ? 'Recommended' : undefined} />
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="mb-2 font-semibold">Where you’ll train</legend>
              {PLACE_OPTIONS.map(p => (
                <Choice key={p.id} type="radio" name="place" checked={place === p.id} onChange={() => setPlace(p.id)} label={p.label} detail={p.detail} />
              ))}
            </fieldset>
          </>
        )}

        {step === 'body' && <BodyStep value={bodyForm} onChange={setBodyForm} sex={sex} onSexChange={setSex} />}
        {step === 'safety' && <SafetyStep value={health} onChange={setHealth} />}
        {step === 'stopped' && stopped.map(m => <p key={m}>{m}</p>)}
        {step === 'plan' && draft && <PlanStep draft={draft} type={type} onChoose={choose} />}
        {step === 'signup' && (
          <>
            <p className="text-muted">
              {authMode === 'signUp'
                ? 'Make a free account so your plan is there when you get to the gym.'
                : 'Sign in, then you can start this plan.'}
            </p>
            <AuthForm mode={authMode} onModeChange={setAuthMode} onDone={authDone} />
          </>
        )}
      </main>

      {(action || error) && (
        <footer className="sticky bottom-0 -mx-5 space-y-2 border-t border-line bg-paper px-5 pt-3 pb-5">
          {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
          {step === 'plan' && signedIn && hasPlan && (
            <p className="text-center text-sm text-muted">This replaces your current plan. Past workouts are kept.</p>
          )}
          {action && (
            <button type="button" disabled={!action.ready} onClick={action.run} className={PRIMARY_BUTTON}>
              {action.label}
            </button>
          )}
          {step === 'welcome' && !signedIn && (
            <Link href="/login" className={`${TEXT_BUTTON} flex items-center justify-center`}>
              I already have an account
            </Link>
          )}
          {step === 'plan' && (
            <button type="button" onClick={startAgain} disabled={busy} className={TEXT_BUTTON}>
              Change my answers
            </button>
          )}
        </footer>
      )}
    </Screen>
  )
}
