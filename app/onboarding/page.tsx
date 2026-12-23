import OnboardingFlow from '@/components/onboarding/OnboardingFlow'
import { createClient } from '@/lib/supabase-server'

export default async function OnboardingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: program } = user
    ? await supabase.from('programs').select('id').eq('is_active', true).maybeSingle()
    : { data: null }
  return <OnboardingFlow signedIn={!!user} hasPlan={!!program} />
}
