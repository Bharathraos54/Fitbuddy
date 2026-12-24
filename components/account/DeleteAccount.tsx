'use client'

import { useState } from 'react'
import Field, { ErrorText } from '@/components/Field'
import { TEXT_BUTTON } from '@/components/Screen'
import { clearDraft } from '@/lib/plans/draft-storage'
import { createClient } from '@/lib/supabase'

const WORD = 'delete'

export default function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = typed.trim().toLowerCase() === WORD

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError('')
    const db = createClient()
    const { error } = await db.rpc('delete_my_account')
    if (error) {
      setError('We couldn’t delete your account. Nothing was removed. Check your connection and try again.')
      setBusy(false)
      return
    }
    clearDraft()
    // The account is gone, so only this device needs to forget it.
    await db.auth.signOut({ scope: 'local' })
    window.location.href = '/login?done=deleted'
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 text-sm font-semibold text-red-700">
        Delete my account
      </button>
    )
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-red-700 bg-white p-4">
      <h2 className="font-semibold">Delete your account?</h2>
      <p className="text-sm">
        This deletes your plan, every workout you’ve logged, your profile and your health limits. We can’t bring them back.
      </p>
      <Field label={`Type “${WORD}” to confirm`} autoComplete="off" autoCapitalize="none" value={typed} onChange={setTyped} />
      <ErrorText>{error}</ErrorText>
      <button disabled={!ready || busy} className="min-h-13 w-full rounded-2xl bg-red-700 px-5 font-semibold text-white disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
        {busy ? 'Deleting…' : 'Delete everything'}
      </button>
      <button type="button" disabled={busy} onClick={() => { setOpen(false); setTyped(''); setError('') }} className={TEXT_BUTTON}>
        Keep my account
      </button>
    </form>
  )
}
