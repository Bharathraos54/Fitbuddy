'use client'

import { createClient } from '@/lib/supabase'

export default function SignOutButton() {
  async function signOut() {
    await createClient().auth.signOut()
    window.location.href = '/login'
  }
  return (
    <button type="button" onClick={signOut} className="min-h-11 text-sm font-semibold text-accent">
      Sign out
    </button>
  )
}
