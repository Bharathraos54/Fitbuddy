import Screen from '@/components/Screen'

/** Shown straight away on a slow connection, so a tap never looks ignored. */
export default function Loading() {
  return (
    <Screen>
      <main role="status" className="pt-24 text-center text-muted">Loading…</main>
    </Screen>
  )
}
