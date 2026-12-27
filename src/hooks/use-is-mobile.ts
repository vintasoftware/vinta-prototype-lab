import { useSyncExternalStore } from 'react'

/** A window narrower than Tailwind's `md`: a phone, or a browser window dragged as narrow as one. */
export const MOBILE_QUERY = '(max-width: 767.98px)'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(MOBILE_QUERY)
  query?.addEventListener?.('change', onChange)
  return () => query?.removeEventListener?.('change', onChange)
}

function isMobile(): boolean {
  return window.matchMedia?.(MOBILE_QUERY)?.matches ?? false
}

/**
 * Whether the viewer is on a phone-sized window. There the header takes two rows of icons, a side
 * panel covers the whole viewer, and the header's menus rise from the bottom edge as sheets. It
 * follows the window as it is resized or the phone is turned.
 */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, isMobile, () => false)
}
