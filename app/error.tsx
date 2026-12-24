'use client'

import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Screen>
      <main className="space-y-4 pt-16">
        <h1 className={`${HEADING} text-2xl`}>We couldn’t load this</h1>
        <p className="text-muted">Your plan and workouts are safe. Check your connection and try again.</p>
        <button type="button" onClick={reset} className={PRIMARY_BUTTON}>Try again</button>
      </main>
    </Screen>
  )
}
