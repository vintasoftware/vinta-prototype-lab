import { vi } from 'vitest'
import { MOBILE_QUERY } from '../src/hooks/use-is-mobile'

/**
 * Makes the window as narrow as a phone for one test, by answering the media query the viewer asks.
 * The setup file restores the real `matchMedia` after each test.
 */
export function usePhoneWindow(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    query =>
      ({
        matches: query === MOBILE_QUERY,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )
}
