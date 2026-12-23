'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'

const INPUT = 'mt-1 min-h-12 w-full rounded-xl border border-line bg-white px-4 text-base focus:outline-3 focus:outline-blue-600'

export type AuthMode = 'signUp' | 'signIn'

type Props = {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  onDone: (mode: AuthMode) => Promise<void> | void
}

export default function AuthForm({ mode, onModeChange, onDone }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [checkEmail, setCheckEmail] = useState(false)
  const signingUp = mode === 'signUp'

  function change(next: AuthMode) {
    setError('')
    onModeChange(next)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { auth } = createClient()
    const { data, error } = signingUp
      ? await auth.signUp({ email, password })
      : await auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    else if (data.session) await onDone(mode)
    // Supabase answers this way, with no error, when the email already has an account.
    else if (data.user?.identities?.length === 0) {
      change('signIn')
      setError('You already have an account with this email. Sign in instead.')
    } else setCheckEmail(true)
    setBusy(false)
  }

  if (checkEmail) {
    return (
      <p role="status" className="rounded-2xl border border-line bg-white p-4">
        Check your email and open the link to confirm your account. Use this same device: if you’ve built a plan, it
        waits here for 24 hours.
      </p>
    )
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-semibold">
        Email
        <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={INPUT} />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          type="password"
          required
          minLength={signingUp ? 6 : undefined}
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          value={password}
          onChange={e => setPassword(e.target.value)}
          className={INPUT}
        />
        {signingUp && <span className="mt-1 block font-normal text-muted">At least 6 characters</span>}
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <button disabled={busy} className={PRIMARY_BUTTON}>
        {busy ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'}
      </button>
      <button type="button" disabled={busy} onClick={() => change(signingUp ? 'signIn' : 'signUp')} className={TEXT_BUTTON}>
        {signingUp ? 'I already have an account' : 'I’m new here'}
      </button>
    </form>
  )
}
