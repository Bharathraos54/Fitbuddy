import type { EmailOtpType } from '@supabase/supabase-js'

// Works out why someone arrived at /auth/callback: back from Google, or from a link in an
// email. They carry a one-time token, which works in any browser, or a code, which only
// works in the browser that asked for it.

const TYPES: EmailOtpType[] = ['recovery', 'signup', 'email']

export type AuthLink = {
  proof: { kind: 'token'; hash: string; type: EmailOtpType } | { kind: 'code'; code: string } | null
  success: string
  failure: string
}

export function readAuthLink(params: URLSearchParams): AuthLink {
  const hash = params.get('token_hash')
  const type = TYPES.find(t => t === params.get('type'))
  const code = params.get('code')
  // Only these two pages are accepted, so a link can't send people anywhere else.
  const next = params.get('next')
  const reset = type === 'recovery' || next === '/reset-password'
  const google = params.get('via') === 'google'
  return {
    proof: hash && type ? { kind: 'token', hash, type } : code ? { kind: 'code', code } : null,
    success: reset ? '/reset-password' : next === '/onboarding' ? '/onboarding' : '/',
    failure: reset ? '/forgot-password?problem=link' : `/login?problem=${google ? 'google' : 'link'}`,
  }
}
