import { reloadPage } from './reload-page'

const RELOADED_AT_KEY = 'postbox:reloaded-at'
const RELOAD_PAUSE_MS = 60_000

/**
 * True when a screen's code did not load. Each deploy renames the files, so a tab opened
 * before it asks for files that are gone, and the rewrite in vercel.json answers with
 * index.html. Each browser words the failure its own way. Safari may complain about the type
 * of that page instead, and Vite has its own message for a missing stylesheet.
 */
export function isStaleChunkError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /dynamically imported module|importing a module script failed|not a valid javascript mime type|unable to preload css/i.test(
      error.message,
    )
  )
}

/**
 * Whether a reload is worth trying. It is not right after another one, because then the files
 * are missing for some other reason and the page would reload forever.
 */
export function canReloadForNewCode(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) > RELOAD_PAUSE_MS
  } catch {
    // Without storage there is no telling, so the person decides.
    return false
  }
}

export function reloadForNewCode(): void {
  sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  reloadPage()
}
