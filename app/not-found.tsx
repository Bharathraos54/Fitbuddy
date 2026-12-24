import Link from 'next/link'
import Screen, { HEADING, PRIMARY_BUTTON } from '@/components/Screen'

export default function NotFound() {
  return (
    <Screen>
      <main className="space-y-4 pt-16">
        <h1 className={`${HEADING} text-2xl`}>This page doesn’t exist</h1>
        <p className="text-muted">The link may be old. Your plan and workouts are safe.</p>
        <Link href="/" className={PRIMARY_BUTTON}>Go to my plan</Link>
      </main>
    </Screen>
  )
}
