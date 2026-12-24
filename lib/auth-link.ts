import type { EmailOtpType } from '@supabase/supabase-js'

// Works out what an emailed link is for. Links can carry a one-time token, which works in
// any browser, or a code, which only works in the browser that asked for it.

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
  // Only this one page is accepted, so a link can't send people anywhere else.
  const reset = type === 'recovery' || params.get('next') === '/reset-password'
  return {
    proof: hash && type ? { kind: 'token', hash, type } : code ? { kind: 'code', code } : null,
    success: reset ? '/reset-password' : '/',
    failure: reset ? '/forgot-password?problem=link' : '/login?problem=link',
  }
}
