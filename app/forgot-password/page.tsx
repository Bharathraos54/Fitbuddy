import ForgotPassword from '@/components/account/ForgotPassword'

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem } = await searchParams
  return <ForgotPassword linkFailed={problem === 'link'} />
}
