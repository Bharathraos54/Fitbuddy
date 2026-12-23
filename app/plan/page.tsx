import Link from 'next/link'
import PlanView from '@/components/plan/PlanView'
import SignOutButton from '@/components/SignOutButton'
import Screen, { HEADING, PRIMARY_BUTTON, TEXT_BUTTON } from '@/components/Screen'
import type { PlanType } from '@/lib/plans/engine'
import type { Plan } from '@/lib/safety/plan-rules'
import { STOP_MESSAGE } from '@/lib/safety/screening'
import { createClient } from '@/lib/supabase-server'

export default async function PlanPage() {
  const supabase = await createClient()
  const { data: program } = await supabase
    .from('programs')
    .select('plan_type, plan')
    .eq('is_active', true)
    .maybeSingle<{ plan_type: PlanType; plan: Plan }>()

  return (
    <Screen>
      <header className="flex items-center justify-between pt-4 pb-3">
        <span className={HEADING}>FitBuddy</span>
        <SignOutButton />
      </header>
      <main className="flex-1 space-y-5 pt-3 pb-8">
        <h1 className={`${HEADING} text-2xl`}>Your 4-week plan</h1>
        {program ? (
          <>
            <PlanView type={program.plan_type} plan={program.plan} />
            <p className="rounded-2xl border border-line bg-white p-4 text-sm">{STOP_MESSAGE}</p>
            <Link href="/workouts" className={PRIMARY_BUTTON}>Start a workout</Link>
            <Link href="/onboarding" className={`${TEXT_BUTTON} flex items-center justify-center`}>
              My goal, schedule or health has changed
            </Link>
          </>
        ) : (
          <>
            <p className="text-muted">You don’t have a plan yet. It takes about 90 seconds to build one.</p>
            <Link href="/onboarding" className={PRIMARY_BUTTON}>Build my plan</Link>
          </>
        )}
      </main>
    </Screen>
  )
}
