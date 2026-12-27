import type { ComponentType, ReactNode } from 'react'
import type { NumberedAnnotation } from '../components/annotation-overlay'
import type { ViewToggle, ViewToggles } from '../hooks/use-view-toggles'
import type { ComponentTree } from '../lib/component-tree'
import type { DeviceFrame, FrameZoom } from '../lib/device-frame'
import type { PresentMode } from '../lib/present-param'
import type { Annotation, CanvasFile, Prototype, PrototypeScreen, ScreenViewport } from '../types'

/** The side panel's own tabs. A custom tab may not take one of these ids. */
export const BUILT_IN_PANEL_TABS = ['doc', 'notes', 'issues', 'dev'] as const

export type BuiltInPanelTab = (typeof BUILT_IN_PANEL_TABS)[number]

/** What the viewer shows right now. A new object on every change, so a tab re-renders with it. */
export interface PrototypeLabState {
  /** Every prototype the viewer found. */
  prototypes: readonly Prototype[]
  /** The prototype open, whole: every state and note of every version. */
  prototype: Prototype
  /** The prototype open as the picked version shows it; the same as `prototype` under All. */
  versionPrototype: Prototype
  /** The screen state on stage, if the prototype has one. */
  screen: PrototypeScreen | undefined
  /** The id of the screen on stage, e.g. `choose-time`. */
  screenId: string
  /** The variant of the screen on stage; `default` for its plain state. */
  variant: string
  /**
   * The component picked on the screen, as the URL names it: an anchor id alone (`book-follow-up`),
   * the path down from the nearest id above it (`follow-up-card/CardContent/Button`), or, with no id
   * above it, the path from the screen (`/Card~1/CardHeader/CardTitle`). See the README's "Linking to
   * one component".
   */
  component: string | undefined
  /** The screen's component tree, as the left rail shows it, with each node's element. */
  componentTree: ComponentTree
  /** The version picked in the header; `undefined` is All. */
  version: string | undefined
  /** Whether Back has a step to go back to. */
  canGoBack: boolean
  /** Which of the viewer's on/off switches are on: the panels, the canvas, Inspect, pins, hotspots. */
  toggles: Readonly<ViewToggles>
  /** Whether distances are being measured, by Measure or a held Alt key. */
  measuring: boolean
  /** The side panel's tab: a built-in one or a custom tab's id. */
  panelTab: string
  /** The viewport the screen is drawn in. */
  viewport: ScreenViewport
  /** The size chosen in the device toolbar; `undefined` is the viewport's default. */
  deviceFrame: DeviceFrame | undefined
  /** The frame's zoom: `fit`, or a fixed scale. */
  zoom: FrameZoom
  /** How the screen is being presented, or `undefined` when it is not. */
  presenting: PresentMode | undefined
  /** The comments on the screen on stage, numbered as their pins are. */
  notes: readonly NumberedAnnotation[]
  /** The comment picked, in the list or by its pin. */
  selectedNoteId: string | undefined
  /** Whether the dev server is there to write comments, names and the canvas back to the files. */
  canEdit: boolean
  /** Whether `uploadShare` can run: the dev server is there and has a bucket set up. */
  canUploadShare: boolean
}

/**
 * What a tab can make the viewer do: the same handlers the viewer's own buttons and keys call.
 * These functions keep their identity for the viewer's whole life, so they are safe in an effect's
 * dependencies and always act on the viewer as it is now.
 */
export interface PrototypeLabActions {
  /** Opens another prototype on its entry screen. */
  openPrototype: (slug: string) => void
  /** Goes to a screen as a link in the prototype would, adding a step to the flow and leaving the canvas. */
  goToScreen: (screenId: string, options?: { variant?: string }) => void
  /** Shows a screen state without adding a step to the flow, as picking a frame on the canvas does. */
  showScreen: (screenId: string, variant?: string) => void
  /** Shows another variant of the screen on stage. */
  selectVariant: (variant: string) => void
  /** Goes back one step in the flow. */
  back: () => void
  /** Starts the prototype again from its entry screen, keeping the version. */
  restart: () => void
  /** Picks a version, or All with `undefined`. */
  pickVersion: (version: string | undefined) => void
  /** Picks a component on the screen by the same selector `component` holds, or clears the pick. */
  pickComponent: (component: string | undefined) => void
  /** Flips one of the viewer's switches, as its key does: turning `notes` on opens the Comments tab too. */
  toggle: (name: ViewToggle) => void
  /** Puts one of the viewer's switches in a known state. */
  setToggle: (name: ViewToggle, on: boolean) => void
  /** Opens the canvas with its arrows, fitted to the whole flow, or closes it if it is open so; the `f` key. */
  openFlow: () => void
  /** Turns Measure on or off; the `m` key. */
  toggleMeasure: () => void
  /** Opens the side panel on a tab: a built-in one or a custom tab's id. */
  openTab: (id: string) => void
  /**
   * Picks a comment, or clears the pick. A pick stays while its prototype is open and its comment's
   * screen is on stage, so to pick one on another screen, show that screen first, in the same handler.
   */
  selectNote: (id: string | undefined) => void
  /** Opens the comment form on the picked component, in the Comments tab, with the cursor in its Title. Dev server only; throws when none is picked. */
  composeComment: () => void
  /** Draws the screen in a viewport, or back in its own with `undefined`. */
  setViewport: (viewport: ScreenViewport | undefined) => void
  /** Sets the frame to a size, or back to the viewport's default with `undefined`. */
  setDeviceFrame: (frame: DeviceFrame | undefined) => void
  /** Sets the frame's zoom. */
  setZoom: (zoom: FrameZoom) => void
  /** Presents the screen on stage, in its frame (the default) or filling the window. Does nothing without a screen. */
  present: (mode?: PresentMode) => void
  /** Stops presenting. */
  stopPresenting: () => void
  /** Shows a short message at the foot of the viewer. */
  showToast: (message: string) => void
  /** Adds a comment to the open prototype's annotations.json, or replaces the one with its id. Dev server only. */
  saveAnnotation: (note: Annotation) => Promise<void>
  /** Removes a comment from the open prototype's annotations.json. Dev server only. */
  deleteAnnotation: (id: string) => Promise<void>
  /**
   * Writes an id onto the picked component in its screen file and picks it by that id, as the rail's
   * name form does. Dev server only, and only for a component with no id of its own.
   */
  nameComponent: (id: string) => Promise<void>
  /** Saves how the canvas is arranged to the open prototype's canvas.json. Dev server only. */
  saveCanvas: (canvas: CanvasFile) => Promise<void>
  /** Saves the screen on stage, or the frame picked on the canvas, as a PNG, as the Dev tab's button does. */
  downloadPng: () => Promise<void>
  /** Saves the view as one static HTML page, as the Share button's Download does. */
  downloadShare: () => Promise<void>
  /** Uploads that page and answers with its public link, as the Share button's Upload does. Needs `canUploadShare`. */
  uploadShare: () => Promise<string>
  /** The element the screen on stage (or the canvas frame picked) is drawn in, for reading the DOM. */
  screenElement: () => HTMLElement | null
}

/** Everything the viewer exposes to a custom tab: what it shows, and how to change it. */
export type PrototypeLabApi = PrototypeLabState & PrototypeLabActions

export interface PanelTabProps {
  api: PrototypeLabApi
}

/** A tab a project adds to the viewer's right-hand panel. */
export interface CustomPanelTab {
  /** Unique, and not one of the built-in tabs' ids: `doc`, `notes`, `issues`, `dev`. */
  id: string
  /** What the tab's trigger shows. A function gets the API, to show a count. */
  label: ReactNode | ((api: PrototypeLabApi) => ReactNode)
  /** Drawn while the tab is open, with the whole viewer API. */
  component: ComponentType<PanelTabProps>
}

/** Identity helper that types a list of tabs, for a tabs module. */
export function definePanelTabs(tabs: readonly CustomPanelTab[]): readonly CustomPanelTab[] {
  return tabs
}

/** The tabs that can be shown: the first of each id, none that shadows a built-in tab. */
export function usableTabs(tabs: readonly CustomPanelTab[]): { tabs: CustomPanelTab[]; problems: string[] } {
  const seen = new Set<string>(BUILT_IN_PANEL_TABS)
  const usable: CustomPanelTab[] = []
  // A set, so a mistake made twice is one line: the Problems tab keys its lines by their text.
  const problems = new Set<string>()
  for (const tab of tabs) {
    if (typeof tab.id !== 'string' || tab.id === '') {
      problems.add('A custom panel tab has no id, so it is left out.')
    } else if ((BUILT_IN_PANEL_TABS as readonly string[]).includes(tab.id)) {
      problems.add(`The custom panel tab "${tab.id}" takes a built-in tab's id, so it is left out.`)
    } else if (seen.has(tab.id)) {
      problems.add(`Two custom panel tabs share the id "${tab.id}"; only the first is shown.`)
    } else {
      seen.add(tab.id)
      usable.push(tab)
    }
  }
  return { tabs: usable, problems: [...problems] }
}

/** The names of every action, so a stable set can forward each one to the latest render's. */
export const ACTION_NAMES = [
  'openPrototype',
  'goToScreen',
  'showScreen',
  'selectVariant',
  'back',
  'restart',
  'pickVersion',
  'pickComponent',
  'toggle',
  'setToggle',
  'openFlow',
  'toggleMeasure',
  'openTab',
  'selectNote',
  'composeComment',
  'setViewport',
  'setDeviceFrame',
  'setZoom',
  'present',
  'stopPresenting',
  'showToast',
  'saveAnnotation',
  'deleteAnnotation',
  'nameComponent',
  'saveCanvas',
  'downloadPng',
  'downloadShare',
  'uploadShare',
  'screenElement',
] as const satisfies readonly (keyof PrototypeLabActions)[]

// Fails to compile when an action is added to the interface but not to the list above.
type MissingAction = Exclude<keyof PrototypeLabActions, (typeof ACTION_NAMES)[number]>
const _everyActionListed: [MissingAction] extends [never] ? true : MissingAction = true
void _everyActionListed

/**
 * Actions whose identity never changes, each calling the one in `latest` when it runs. The viewer
 * fills `latest` on every render, so a tab holding an old reference still acts on the current view.
 */
export function forwardActions(latest: { current: PrototypeLabActions | null }): PrototypeLabActions {
  const forwarded: Record<string, unknown> = {}
  for (const name of ACTION_NAMES) {
    forwarded[name] = (...args: unknown[]) => {
      const current = latest.current
      if (current === null) {
        throw new Error(`prototype-lab: ${name} was called before the viewer was ready.`)
      }
      return (current[name] as (...a: unknown[]) => unknown)(...args)
    }
  }
  return forwarded as unknown as PrototypeLabActions
}
