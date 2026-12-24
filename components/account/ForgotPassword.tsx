'use client'

import Link from 'next/link'
import { useState } from 'react'
import Field, { ErrorText } from '@/components/Field'
import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'
import { authMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase'

export default function ForgotPassword({ linkFailed }: { linkFailed: boolean }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })
    if (error) setError(authMessage(error))
    else setSent(true)
    setBusy(false)
  }

  return (
    <Screen>
      <header className="flex items-center pt-4 pb-3">
        <Link href="/login" className="flex min-h-11 items-center font-semibold text-accent">← Sign in</Link>
      </header>
      <main className="flex-1 space-y-5 pt-1 pb-8">
        <h1 className={`${HEADING} text-2xl`}>Reset your password</h1>
        {sent ? (
          // The same words whether or not the account exists, so nobody can check who uses FitBuddy.
          <p role="status" className="rounded-2xl border border-line bg-white p-4">
            If there’s an account for {email}, we’ve sent it a link. It can take a few minutes. Check your spam folder too.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p className="text-muted">
              {linkFailed
                ? 'That link has expired or was already used. We can send you a new one.'
                : 'Enter your email and we’ll send you a link to choose a new password.'}
            </p>
            <Field label="Email" type="email" required autoComplete="email" value={email} onChange={setEmail} />
            <ErrorText>{error}</ErrorText>
            <button disabled={busy} className={PRIMARY_BUTTON}>{busy ? 'Please wait…' : 'Send me a link'}</button>
          </form>
        )}
      </main>
    </Screen>
  )
}
