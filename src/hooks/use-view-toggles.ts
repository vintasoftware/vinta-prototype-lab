import { useCallback, useMemo, useState } from 'react'

/** Everything about the viewer that is simply on or off. */
export type ViewToggle = 'notes' | 'hotspots' | 'inspect' | 'canvas' | 'arrows' | 'screens' | 'doc'

export type ViewToggles = Record<ViewToggle, boolean>

/** The two that are panels, either side of the stage. */
export type PanelToggle = 'screens' | 'doc'

function isPanel(name: ViewToggle): name is PanelToggle {
  return name === 'screens' || name === 'doc'
}

/**
 * How the viewer opens: the screens panel out, and the screen otherwise left alone, with the doc
 * panel shut and comments hidden. `c` and `]` bring them back.
 */
const OPENING_TOGGLES: ViewToggles = {
  notes: false,
  hotspots: false,
  inspect: false,
  canvas: false,
  // The canvas's arrow layer: where each control leads. On, so the canvas opens as the flow map did.
  arrows: true,
  screens: true,
  doc: false,
}

/**
 * The key that flips each one. `a` (arrows) works only on the canvas and `f` opens the canvas with
 * its arrows on, so the viewer handles both itself.
 */
export const TOGGLE_KEYS: Readonly<Record<string, ViewToggle>> = {
  c: 'notes',
  h: 'hotspots',
  i: 'inspect',
  v: 'canvas',
  '[': 'screens',
  ']': 'doc',
}

export interface ViewToggleState {
  toggles: ViewToggles
  /** Flips one. */
  toggle: (name: ViewToggle) => void
  /** Puts one in a known state, for the cases that are not a flip — a link leaving the flow map. */
  setToggle: (name: ViewToggle, on: boolean) => void
  /** The panels as a wide window has them, which is what is remembered between visits. */
  widePanels: Record<PanelToggle, boolean>
}

/**
 * The viewer's on/off state, in one place.
 *
 * Holding them together is what keeps a new toggle from being four separate additions — a piece of
 * state, a key, a pair of props, and a button.
 *
 * `opening` overrides how the viewer opens, as the panels remembered from an earlier visit do.
 *
 * `onePanel` is for a phone, where a panel covers the viewer: both start shut, so the screen is what
 * shows first, and opening one shuts the other. Those are kept apart from the wide window's panels,
 * which come back as they were once the window is wide again.
 */
export function useViewToggles(opening: Partial<ViewToggles> = {}, onePanel = false): ViewToggleState {
  const [wide, setWide] = useState<ViewToggles>(() => ({ ...OPENING_TOGGLES, ...opening }))
  const [coveringPanel, setCoveringPanel] = useState<PanelToggle | undefined>(undefined)

  const toggle = useCallback(
    (name: ViewToggle) => {
      if (onePanel && isPanel(name)) {
        setCoveringPanel(current => (current === name ? undefined : name))
        return
      }
      setWide(current => ({ ...current, [name]: !current[name] }))
    },
    [onePanel]
  )

  const setToggle = useCallback(
    (name: ViewToggle, on: boolean) => {
      if (onePanel && isPanel(name)) {
        setCoveringPanel(current => (on ? name : current === name ? undefined : current))
        return
      }
      setWide(current => (current[name] === on ? current : { ...current, [name]: on }))
    },
    [onePanel]
  )

  const toggles = useMemo(
    () => (onePanel ? { ...wide, screens: coveringPanel === 'screens', doc: coveringPanel === 'doc' } : wide),
    [onePanel, wide, coveringPanel]
  )
  const widePanels = useMemo(() => ({ screens: wide.screens, doc: wide.doc }), [wide.screens, wide.doc])

  return { toggles, toggle, setToggle, widePanels }
}
