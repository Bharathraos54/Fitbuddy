'use client'

import Link from 'next/link'
import { useState } from 'react'
import Field, { ErrorText } from '@/components/Field'
import { PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'
import { authMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase'

/** For accounts made with an email and password, before Google sign-in. New people can't sign up here. */
export default function EmailSignIn({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await createClient().auth.signInWithPassword({ email, password })
    if (!error) return onDone()
    setError(authMessage(error))
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email" type="email" required autoComplete="email" value={email} onChange={setEmail} />
      <Field label="Password" type="password" required autoComplete="current-password" value={password} onChange={setPassword} />
      <ErrorText>{error}</ErrorText>
      <button disabled={busy} className={PRIMARY_BUTTON}>{busy ? 'Please wait…' : 'Sign in'}</button>
      <Link href="/forgot-password" className={`${TEXT_BUTTON} flex items-center justify-center`}>I forgot my password</Link>
    </form>
  )
}
