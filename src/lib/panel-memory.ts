/** Where the side panels' state is kept between visits. */
export const PANELS_KEY = 'prototype-lab.panels'

/** Which side panels are out, and the tab the right-hand one shows. */
export interface PanelMemory {
  /** The left rail: screens and components. */
  screens: boolean
  /** The right-hand panel. */
  doc: boolean
  /** The right-hand panel's tab: a built-in one, or the id of a tab the project added. */
  tab: string
}

/**
 * The panels as they were left, so a reload — the dev server's after a file changes, or the
 * browser's — opens them the same way. Anything unreadable counts as nothing saved, and each
 * field is checked on its own, so one bad value does not lose the others.
 */
export function readPanelMemory(): Partial<PanelMemory> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(PANELS_KEY) ?? '{}')
    if (typeof stored !== 'object' || stored === null) {
      return {}
    }
    const { screens, doc, tab } = stored as Record<string, unknown>
    return {
      ...(typeof screens === 'boolean' ? { screens } : {}),
      ...(typeof doc === 'boolean' ? { doc } : {}),
      ...(typeof tab === 'string' && tab !== '' ? { tab } : {}),
    }
  } catch {
    return {}
  }
}

/** Saves the panels for the next visit. */
export function writePanelMemory(memory: PanelMemory): void {
  try {
    window.localStorage.setItem(PANELS_KEY, JSON.stringify(memory))
  } catch {
    // A browser that refuses storage still opens and closes the panels; it only forgets them.
  }
}
