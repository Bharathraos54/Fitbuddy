'use client'

import { useState } from 'react'
import { ErrorText } from '@/components/Field'
import { authMessage } from '@/lib/auth-errors'
import { readDraft } from '@/lib/plans/draft-storage'
import { createClient } from '@/lib/supabase'

/** Signs in, or makes an account the first time. Leaves for Google and comes back to /auth/callback. */
export default function GoogleSignIn() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function go() {
    setBusy(true)
    setError('')
    // An unsaved plan waits on this device, and onboarding picks it up again.
    const next = readDraft() ? '/onboarding' : '/'
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?via=google&next=${next}`,
        // Lets people choose, when a phone has more than one Google account.
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      setError(authMessage(error))
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={busy}
        onClick={go}
        className="flex min-h-13 w-full items-center justify-center gap-3 rounded-2xl border border-ink bg-white px-5 font-semibold disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <GoogleLogo />
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <ErrorText>{error}</ErrorText>
      <p className="text-center text-sm text-muted">
        Google shares your name, email and profile picture with us.{' '}
        <a href="/privacy" target="_blank" className="underline">How we use your information</a>
      </p>
    </div>
  )
}

function GoogleLogo() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
