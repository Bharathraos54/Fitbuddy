'use client'

import './globals.css'

/** The last resort, when even the page around the app fails. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body className="bg-paper p-6 pt-16 font-sans text-ink">
        <h1 className="text-2xl font-bold">FitBuddy hit a problem</h1>
        <p className="mt-3 text-muted">Your plan and workouts are safe. Please try again.</p>
        <button type="button" onClick={reset} className="mt-6 min-h-13 w-full max-w-md rounded-2xl bg-ink font-semibold text-white">
          Try again
        </button>
      </body>
    </html>
  )
}
