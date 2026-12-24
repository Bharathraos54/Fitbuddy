import SignInScreen from '@/components/SignInScreen'

const NOTICES: Record<string, string> = {
  link: 'That link didn’t sign you in. Your email may already be confirmed, so try signing in below.',
  google: 'Google sign-in didn’t finish. Please try again.',
  deleted: 'Your account and everything in it has been deleted.',
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ problem?: string; done?: string }> }) {
  const { problem, done } = await searchParams
  return <SignInScreen notice={NOTICES[problem ?? done ?? '']} />
}
