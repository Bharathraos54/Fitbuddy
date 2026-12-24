import { NextResponse, type NextRequest } from 'next/server'
import { readAuthLink } from '@/lib/auth-link'
import { createClient } from '@/lib/supabase-server'

/** Where links in our emails land: confirming an account, or resetting a password. */
export async function GET(request: NextRequest) {
  const { proof, success, failure } = readAuthLink(request.nextUrl.searchParams)
  let ok = false
  if (proof) {
    const { auth } = await createClient()
    const { error } =
      proof.kind === 'token'
        ? await auth.verifyOtp({ token_hash: proof.hash, type: proof.type })
        : await auth.exchangeCodeForSession(proof.code)
    ok = !error
  }
  return NextResponse.redirect(new URL(ok ? success : failure, request.url))
}
