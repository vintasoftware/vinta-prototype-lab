/** `?theme=` in the page address picks the look of the viewer's own chrome. */
export const THEME_PARAM = 'theme'

/** What a host app can ask for: one of the two looks, or whichever the operating system is in. */
export type ViewerTheme = 'light' | 'dark' | 'system'

/** The look the chrome is drawn in, once `system` is settled. */
export type ResolvedTheme = 'light' | 'dark'

const THEMES: readonly ViewerTheme[] = ['light', 'dark', 'system']

/** The theme a page's query string asks for: `?theme=light`, `dark` or `system`. Any other value is none. */
export function themeIn(search: string): ViewerTheme | undefined {
  const value = new URLSearchParams(search).get(THEME_PARAM)
  return THEMES.find(theme => theme === value)
}

/**
 * The theme to open in: the query string's, else the one the page was mounted with, else light, the
 * way the viewer looked before it had a theme.
 */
export function chosenTheme(search: string, fallback?: ViewerTheme): ViewerTheme {
  return themeIn(search) ?? fallback ?? 'light'
}
