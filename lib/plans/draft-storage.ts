import type { Draft } from './draft.ts'
import type { PlanType } from './engine.ts'

// Keeps an unsaved plan on this device while someone makes an account or confirms
// their email. It never holds health answers, and is dropped after a day.

const KEY = 'fitbuddy-draft-v1'
const MAX_AGE_MS = 24 * 60 * 60 * 1000

export type StoredDraft = { draft: Draft; type: PlanType }

export function storeDraft(value: StoredDraft) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...value, at: Date.now() }))
  } catch {
    // Private browsing can block storage. The plan still works on this page.
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}

export function readDraft(): StoredDraft | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (stored && Date.now() - stored.at < MAX_AGE_MS && stored.draft.options.length > 0) {
      return { draft: stored.draft, type: stored.type }
    }
  } catch {}
  clearDraft()
  return null
}
