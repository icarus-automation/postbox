import { useSyncExternalStore } from 'react'

/** Where a person's columns are kept. It is a view preference, so it stays in this browser. */
export const LEAD_COLUMNS_KEY = 'leadColumns'

/** The columns someone picked, or null while the table is on its default set. */
type Picks = readonly string[] | null

const listeners = new Set<() => void>()
let picks: Picks = null
let stored: string | null = null

/** Reads storage again only when it changed, because React needs the same array each time. */
function getPicks(): Picks {
  try {
    const current = localStorage.getItem(LEAD_COLUMNS_KEY)
    if (current !== stored) {
      stored = current
      picks = parsePicks(current)
    }
  } catch {
    // The browser blocks storage. The picks still hold for this visit.
  }
  return picks
}

/** Anything but a list of keys counts as no pick, because anyone can put text there. */
function parsePicks(text: string | null): Picks {
  try {
    const value: unknown = JSON.parse(text ?? 'null')
    return Array.isArray(value) && value.every((key) => typeof key === 'string') ? value : null
  } catch {
    return null
  }
}

/** Null goes back to the default set, which takes in fields added later. */
export function setLeadColumns(next: Picks): void {
  picks = next
  try {
    if (next === null) localStorage.removeItem(LEAD_COLUMNS_KEY)
    else localStorage.setItem(LEAD_COLUMNS_KEY, JSON.stringify(next))
    stored = localStorage.getItem(LEAD_COLUMNS_KEY)
  } catch {
    // As above.
  }
  for (const notify of listeners) notify()
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify)
  // Another tab changed them.
  window.addEventListener('storage', notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', notify)
  }
}

export function useLeadColumns(): Picks {
  return useSyncExternalStore(subscribe, getPicks)
}
