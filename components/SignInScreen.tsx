'use client'

import Link from 'next/link'
import { useState } from 'react'
import EmailSignIn from '@/components/EmailSignIn'
import GoogleSignIn from '@/components/GoogleSignIn'
import Screen, { HEADING, TEXT_BUTTON } from '@/components/Screen'
import { readDraft } from '@/lib/plans/draft-storage'

export default function SignInScreen({ notice }: { notice?: string }) {
  const [byEmail, setByEmail] = useState(false)

  // A full page load, so the server sees the new session. An unsaved plan comes first.
  function done() {
    window.location.href = readDraft() ? '/onboarding' : '/'
  }

  return (
    <Screen>
      <header className="pt-4 pb-3 text-center">
        <span className={HEADING}>FitBuddy</span>
      </header>
      <main className="flex-1 space-y-5 pt-5 pb-6">
        <h1 className={`${HEADING} text-2xl`}>Welcome back</h1>
        {notice && <p role="status" className="rounded-2xl border border-line bg-white p-4 text-sm">{notice}</p>}
        <GoogleSignIn />
        {byEmail ? (
          <EmailSignIn onDone={done} />
        ) : (
          <button type="button" onClick={() => setByEmail(true)} className={TEXT_BUTTON}>Sign in with an email and password</button>
        )}
        <p className="text-center text-sm text-muted">
          New here? <Link href="/onboarding" className="font-semibold text-accent">Build a plan first</Link>
        </p>
      </main>
    </Screen>
  )
}
