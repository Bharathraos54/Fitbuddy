'use client'

import { useState } from 'react'
import AuthForm, { type AuthMode } from './AuthForm'
import Screen, { HEADING } from '@/components/Screen'
import { readDraft } from '@/lib/plans/draft-storage'

export default function SignInScreen({ notice }: { notice?: string }) {
  const [mode, setMode] = useState<AuthMode>('signIn')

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
        <h1 className={`${HEADING} text-2xl`}>{mode === 'signIn' ? 'Welcome back' : 'Create your account'}</h1>
        {notice && <p role="status" className="rounded-2xl border border-line bg-white p-4 text-sm">{notice}</p>}
        <AuthForm mode={mode} onModeChange={setMode} onDone={done} />
      </main>
    </Screen>
  )
}
