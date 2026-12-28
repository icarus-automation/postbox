import { useSyncExternalStore } from 'react'

/** Below Tailwind's `md`, where the sidebar becomes a sheet. */
const PHONE = '(max-width: 767px)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia(PHONE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches)
}
