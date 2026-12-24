'use client'

import Link from 'next/link'
import { useState } from 'react'
import Field, { ErrorText } from '@/components/Field'
import { authMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase'
import { PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'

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
      ? await auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } })
      : await auth.signInWithPassword({ email, password })
    if (error) setError(authMessage(error))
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
      <Field label="Email" type="email" required autoComplete="email" value={email} onChange={setEmail} />
      <Field
        label="Password"
        type="password"
        required
        minLength={signingUp ? 6 : undefined}
        autoComplete={signingUp ? 'new-password' : 'current-password'}
        value={password}
        onChange={setPassword}
        hint={signingUp ? 'At least 6 characters' : undefined}
      />
      <ErrorText>{error}</ErrorText>
      <button disabled={busy} className={PRIMARY_BUTTON}>
        {busy ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'}
      </button>
      <button type="button" disabled={busy} onClick={() => change(signingUp ? 'signIn' : 'signUp')} className={TEXT_BUTTON}>
        {signingUp ? 'I already have an account' : 'I’m new here'}
      </button>
      {signingUp ? (
        <p className="text-center text-sm text-muted">
          <a href="/privacy" target="_blank" className="underline">How we use your information</a>
        </p>
      ) : (
        <Link href="/forgot-password" className={`${TEXT_BUTTON} flex items-center justify-center`}>I forgot my password</Link>
      )}
    </form>
  )
}
