import Link from 'next/link'
import Screen, { HEADING } from '@/components/Screen'
import SignOutButton from '@/components/SignOutButton'
import { createClient } from '@/lib/supabase-server'

const CARD = 'rounded-2xl border border-line bg-white p-4'

export default async function AccountPage() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()

  return (
    <Screen>
      <header className="flex items-center pt-4 pb-3">
        <Link href="/plan" className="flex min-h-11 items-center font-semibold text-accent">← My plan</Link>
      </header>
      <main className="flex-1 space-y-5 pt-1 pb-8">
        <h1 className={`${HEADING} text-2xl`}>My account</h1>
        <section className={CARD}>
          <p className="text-sm text-muted">Signed in as</p>
          <p className="font-semibold break-words">{user?.email}</p>
          <SignOutButton />
        </section>
        <section className={`${CARD} space-y-2 text-sm`}>
          <h2 className="text-base font-semibold">Add FitBuddy to your phone</h2>
          <p><span className="font-semibold">iPhone:</span> open FitBuddy in Safari, tap Share, then Add to Home Screen.</p>
          <p><span className="font-semibold">Android:</span> open it in Chrome, tap the menu (⋮), then Add to Home screen or Install app.</p>
          <p className="text-muted">You still need a connection to log your sets.</p>
        </section>
        <section className={`${CARD} space-y-2 text-sm`}>
          <p><Link href="/privacy" className="font-semibold text-accent">Your privacy</Link></p>
          <p>
            Exercise data by{' '}
            <a href="https://repdb.co" target="_blank" rel="noreferrer" className="underline">RepDB (repdb.co)</a>
          </p>
          <p className="text-muted">FitBuddy gives general fitness guidance, not medical advice.</p>
        </section>
        {/* DeleteAccount goes here once migration 006 has run. Until then we delete accounts by hand. */}
        <p className="text-sm text-muted">Want your account deleted? Ask the person who invited you, and we’ll remove everything in it.</p>
      </main>
    </Screen>
  )
}
