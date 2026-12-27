import type { CSSProperties } from 'react'
import type { ResolvedTheme } from './theme-param'

/**
 * The colours of an open comment card, as fixed values rather than the page's tokens.
 *
 * A card sits over a prototype's screen, and a project may redefine `--popover`, `--border` or any
 * other token on `:root` — even make one transparent. The card sets every token it and its Markdown
 * body read on itself, inline, so nothing a project's stylesheet does to the tokens reaches it, and
 * its background is always opaque: a comment stays readable over any UI.
 */
const SURFACES: Record<ResolvedTheme, Record<string, string>> = {
  light: {
    '--popover': '#ffffff',
    '--popover-foreground': '#212529',
    '--foreground': '#212529',
    '--muted': '#f1f3f5',
    '--muted-foreground': '#495057',
    '--border': '#dee2e6',
    '--text-link': '#228be6',
  },
  // The dark viewer's slate palette.
  dark: {
    '--popover': 'oklch(0.213 0.022 267)',
    '--popover-foreground': 'oklch(0.985 0.002 264)',
    '--foreground': 'oklch(0.985 0.002 264)',
    '--muted': 'oklch(0.279 0.022 266)',
    '--muted-foreground': 'oklch(0.71 0.018 264)',
    '--border': 'oklch(0.32 0.022 266)',
    '--text-link': 'oklch(0.82 0.105 264)',
  },
}

export function commentSurfaceStyle(theme: ResolvedTheme): CSSProperties {
  const tokens = SURFACES[theme]
  return {
    ...tokens,
    backgroundColor: tokens['--popover'],
    color: tokens['--popover-foreground'],
    borderColor: tokens['--border'],
    opacity: 1,
  } as CSSProperties
}
