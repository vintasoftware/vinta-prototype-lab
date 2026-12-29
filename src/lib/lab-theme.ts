import type { CSSProperties } from 'react'
import type { ResolvedTheme, ViewerTheme } from './theme-param'
import { DARK_TOKEN_NAMES } from './theme-tokens'

/**
 * On the viewer's root and its portal host: `light` or `dark`. The chrome's dark tokens and its
 * `dark:` styles hang on this attribute and never on a `dark` class, which belongs to the project:
 * a screen that uses `dark:` utilities must not change because the viewer around it is dark.
 */
export const LAB_THEME_ATTRIBUTE = 'data-lab-theme'

/** On the element a screen is drawn in. The chrome's dark styles stop here. */
export const LAB_SCREEN_ATTRIBUTE = 'data-lab-screen'

/** On the element the chrome's popovers are drawn in, beside the viewer's root. */
export const LAB_PORTAL_ATTRIBUTE = 'data-lab-portal'

export interface LabTheme {
  theme: ResolvedTheme
  /**
   * What a screen's root sets back, at the value the page has outside the viewer, so the screen keeps
   * what the project's stylesheet gives it: the text colour, and while the chrome is dark every token
   * the dark theme redefines.
   */
  screenStyle: CSSProperties | undefined
  /** Where the chrome's popovers go, so they take the theme too. */
  portal: HTMLElement | undefined
}

const UNTHEMED: LabTheme = { theme: 'light', screenStyle: undefined, portal: undefined }

let current: LabTheme = UNTHEMED
const listeners = new Set<() => void>()

export function labTheme(): LabTheme {
  return current
}

export function subscribeLabTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function publish(next: LabTheme): void {
  current = next
  for (const listener of listeners) {
    listener()
  }
}

/**
 * The project's values, read from just outside the viewer's root, where no theme of the viewer's
 * reaches: its tokens with the project stylesheet's overrides, its text colour and its colour scheme.
 */
export function readScreenStyle(container: HTMLElement, theme: ResolvedTheme): CSSProperties {
  const outside = container.parentElement ?? container.ownerDocument.documentElement
  const computed = getComputedStyle(outside)
  if (theme === 'light') {
    return { color: computed.color }
  }
  const style: Record<string, string> = {}
  for (const name of DARK_TOKEN_NAMES) {
    const value = computed.getPropertyValue(name).trim()
    // A token the page does not define is cleared, so the chrome's value does not show through.
    style[name] = value === '' ? 'initial' : value
    // The chrome's own copy, for what the package draws in a screen. See `chrome-tokens.css`.
    const own = computed.getPropertyValue(`--lab-${name.slice(2)}`).trim()
    if (own !== '') {
      style[`--lab-${name.slice(2)}`] = own
    }
  }
  // The two inherited properties the dark chrome sets on its root.
  style.color = computed.color
  style.colorScheme = computed.getPropertyValue('color-scheme') || 'normal'
  return style
}

function sameStyle(a: CSSProperties | undefined, b: CSSProperties | undefined): boolean {
  if (a === undefined || b === undefined) {
    return a === b
  }
  const [left, right] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => left[key] === right[key])
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

/**
 * Puts the viewer's chrome in a theme, on `container` and on a portal host beside it, and keeps it
 * there: `system` follows the operating system as it changes. Called before the first render, so a
 * dark page never draws light. The returned function takes the theme off again.
 */
export function startLabTheme(container: HTMLElement, theme: ViewerTheme): () => void {
  const doc = container.ownerDocument
  const view = doc.defaultView
  const system = theme === 'system' ? view?.matchMedia?.(DARK_QUERY) : undefined

  const portal = doc.createElement('div')
  portal.setAttribute(LAB_PORTAL_ATTRIBUTE, '')
  doc.body.appendChild(portal)

  const resolved = (): ResolvedTheme => (theme === 'system' ? (system?.matches ? 'dark' : 'light') : theme)

  const apply = () => {
    const next = resolved()
    container.setAttribute(LAB_THEME_ATTRIBUTE, next)
    portal.setAttribute(LAB_THEME_ATTRIBUTE, next)
    publish({ theme: next, screenStyle: readScreenStyle(container, next), portal })
  }

  // The project's stylesheet changing under the dev server changes the values the screens copy, and so
  // does a class or attribute a screen puts on the page, such as `dark` on the root element.
  const refresh = () => {
    const screenStyle = readScreenStyle(container, current.theme)
    if (!sameStyle(screenStyle, current.screenStyle)) {
      publish({ ...current, screenStyle })
    }
  }
  const styles = view != null && 'MutationObserver' in view ? new view.MutationObserver(() => refresh()) : undefined
  styles?.observe(doc.head, { childList: true, subtree: true, characterData: true })
  styles?.observe(doc.documentElement, { attributes: true })
  styles?.observe(doc.body, { attributes: true })
  // A stylesheet added by `<link>` has no rules until it loads.
  doc.head.addEventListener('load', refresh, true)

  apply()
  system?.addEventListener('change', apply)

  return () => {
    system?.removeEventListener('change', apply)
    styles?.disconnect()
    doc.head.removeEventListener('load', refresh, true)
    container.removeAttribute(LAB_THEME_ATTRIBUTE)
    portal.remove()
    publish(UNTHEMED)
  }
}
