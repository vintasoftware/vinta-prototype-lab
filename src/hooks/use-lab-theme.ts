import { type CSSProperties, useSyncExternalStore } from 'react'
import { LAB_SCREEN_ATTRIBUTE, type LabTheme, labTheme, subscribeLabTheme } from '../lib/lab-theme'

/** The theme the viewer's chrome is in now. */
export function useLabTheme(): LabTheme {
  return useSyncExternalStore(subscribeLabTheme, labTheme, labTheme)
}

/**
 * What the element a screen is drawn in carries: the mark that stops the chrome's dark styles, and,
 * while the chrome is dark, the project's own token values. Spread it on the element, with any
 * style of the element's own passed in.
 */
export function useScreenSurface(style?: CSSProperties): { [LAB_SCREEN_ATTRIBUTE]: ''; style?: CSSProperties } {
  const { screenStyle } = useLabTheme()
  const merged = screenStyle === undefined ? style : { ...screenStyle, ...style }
  return { [LAB_SCREEN_ATTRIBUTE]: '', ...(merged === undefined ? {} : { style: merged }) }
}
