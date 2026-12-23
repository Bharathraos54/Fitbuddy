import { redirect } from 'next/navigation'

// The plan is home for now. proxy.ts sends signed-out visitors to onboarding first.
export default function HomePage() {
  redirect('/plan')
}
