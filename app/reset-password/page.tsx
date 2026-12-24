'use client'

import { useState } from 'react'
import Field, { ErrorText } from '@/components/Field'
import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'
import { authMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase'

/** Opened from the emailed link, which has already signed them in. */
export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { auth } = createClient()
    const { error } = await auth.updateUser({ password })
    if (error) {
      setError(authMessage(error))
      setBusy(false)
      return
    }
    // Someone else may know the old password, so other devices have to sign in again.
    await auth.signOut({ scope: 'others' })
    window.location.href = '/'
  }

  return (
    <Screen>
      <main className="flex-1 space-y-5 pt-16 pb-8">
        <h1 className={`${HEADING} text-2xl`}>Choose a new password</h1>
        <form onSubmit={submit} className="space-y-4">
          <Field
            label="New password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            hint="At least 6 characters. This signs you out on your other devices."
          />
          <ErrorText>{error}</ErrorText>
          <button disabled={busy} className={PRIMARY_BUTTON}>{busy ? 'Please wait…' : 'Save new password'}</button>
        </form>
      </main>
    </Screen>
  )
}
