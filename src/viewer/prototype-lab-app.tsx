import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnnotationOverlay, type NumberedAnnotation } from '../components/annotation-overlay'
import { InspectOverlay } from '../components/inspect-overlay'
import { MeasureOverlay } from '../components/measure-overlay'
import { PrototypeFrame } from '../components/prototype-frame'
import {
  PrototypeRuntime,
  type RuntimeVersion,
  type ScreenNavigation,
  VersionProvider,
} from '../components/prototype-runtime'
import { ResizableFrame } from '../components/resizable-frame'
import { useAnchorRects } from '../hooks/use-anchor-rects'
import { useComponentTree } from '../hooks/use-component-tree'
import { useElementSize } from '../hooks/use-element-size'
import { useFlowLinks } from '../hooks/use-flow-links'
import { useInspectMode } from '../hooks/use-inspect-mode'
import { useInspectRects } from '../hooks/use-inspect-rects'
import { useIsMobile } from '../hooks/use-is-mobile'
import { useKeyHeld } from '../hooks/use-key-held'
import { usePrototypeSession } from '../hooks/use-prototype-session'
import { useStorybookLinks } from '../hooks/use-storybook-links'
import { TOGGLE_KEYS, useViewToggles } from '../hooks/use-view-toggles'
import { useVisibleBox } from '../hooks/use-visible-box'
import { type AnnotationEdit, annotationId } from '../lib/annotation-edit'
import { annotationsForScreen } from '../lib/annotations'
import {
  canEditAnnotations,
  nameElement,
  saveAnnotationEdit,
  saveCanvas as saveCanvasFile,
} from '../lib/annotations-api'
import { componentSelector, resolveComponentSelector } from '../lib/component-link'
import { ancestorPaths, nearestNodePath } from '../lib/component-tree'
import { DEFAULT_VARIANT, FRAME_HEIGHT, VIEWPORT_LABEL, VIEWPORT_WIDTH } from '../lib/constants'
import {
  type DeviceFrame,
  type DeviceSettings,
  fitScale,
  frameCaption,
  frameName,
  frameScale,
  readDeviceSettings,
  viewportOfWidth,
  writeDeviceSettings,
} from '../lib/device-frame'
import { distinctScreens, resolveScreen } from '../lib/discovery'
import { embeddedIn } from '../lib/embed-param'
import { exportPng, pngFileName } from '../lib/export-png'
import { type FlowNodeKey, flowNodeKey, type ScreenLinks } from '../lib/flow-graph'
import { boxModel, measureBetween } from '../lib/measure'
import { readPanelMemory, writePanelMemory } from '../lib/panel-memory'
import { playerHrefFrom } from '../lib/player-href'
import { type PresentMode, presentModeIn, writePresenting } from '../lib/present-param'
import { SOURCE_ATTRIBUTE, suggestAnchorId } from '../lib/source-ref'
import { nextPaint } from '../lib/static-snapshot'
import { findStorybookLink, type StorybookOptions } from '../lib/storybook-links'
import { linkToastText, listedIn, outOfVersion, statesForVersion } from '../lib/version'
import type { Annotation, Prototype, ScreenViewport } from '../types'
import { cn } from '../ui'
import { type CanvasShareHandle, CanvasView } from './canvas/canvas-view'
import { type CommentDraft, chosenName } from './comment-composer'
import { type DraftPlace, draftKey, type UnsavedComment, useCommentDrafts } from './comment-drafts'
import { DevPanel } from './dev-panel'
import { EmptyLab } from './empty-lab'
import {
  BUILT_IN_PANEL_TABS,
  type CustomPanelTab,
  forwardActions,
  type PrototypeLabActions,
  type PrototypeLabApi,
  usableTabs,
} from './lab-api'
import { PresentingStage } from './presenting-stage'
import {
  type CapturedShare,
  type CommentGroup,
  captureShare,
  downloadShare,
  type ShareStatus,
  type ShareView,
  uploadShare,
} from './share'
import { ShareButton } from './share-button'
import { type PanelTab, type PendingComment, SidePanel } from './side-panel'
import { SlidePanel } from './slide-panel'
import { VersionPlaceholder, ViewerToast } from './version-notices'
import { ViewerHeader } from './viewer-header'
import { ViewerSidebar } from './viewer-sidebar'

export interface PrototypeLabAppProps {
  prototypes: Prototype[]
  /** Where the component tree finds Storybook pages to link to; `false` shows no links. */
  storybook?: StorybookOptions | false
  /**
   * Shows the Mobile / Tablet / Desktop switcher; `false` draws every screen in its own viewport,
   * unless a size is chosen in the device toolbar, which shows either way.
   */
  viewportSwitcher?: boolean
  /** The guided tour player's address. The header links to it only when it is given. */
  player?: string
  /** Whether the dev server can upload shares. Left out of a built copy, which can only download them. */
  share?: ShareStatus
  /** The project's own tabs for the right-hand panel. Each is drawn with the whole viewer API. */
  tabs?: readonly CustomPanelTab[]
}

const NO_TABS: readonly CustomPanelTab[] = []

const AUTHOR_KEY = 'prototype-lab.author'

const NONE_MISSING: ReadonlySet<string> = new Set()

function rememberedAuthor(): string {
  try {
    return window.localStorage.getItem(AUTHOR_KEY) ?? ''
  } catch {
    return ''
  }
}

/**
 * The viewer: a prototype's screens on the left, the screen on stage in the middle with the
 * designers' comments drawn over it, and the prototype's documentation on the right. Either side
 * closes, so the screen can have the window to itself. The stage can give way to the canvas,
 * which shows every screen and where each control leads.
 */
export function PrototypeLabApp({
  prototypes: loaded,
  storybook: storybookOptions,
  viewportSwitcher = true,
  player,
  share: shareStatus,
  tabs: givenTabs = NO_TABS,
}: PrototypeLabAppProps) {
  const [prototypes, setPrototypes] = useState(loaded)
  const session = usePrototypeSession(prototypes)
  const { prototype: fullPrototype, screen, state } = session

  // The version picked in the header. The rest of the viewer works on `prototype`, which holds only
  // the states and notes of that version; the session keeps the whole one, so a deep link to a
  // state outside the version still resolves and shows the placeholder.
  const versions = fullPrototype?.doc.versions
  const runtimeVersion = useMemo(
    (): RuntimeVersion | undefined =>
      versions === undefined
        ? undefined
        : { versions, ...(state.version === undefined ? {} : { selected: state.version }) },
    [versions, state.version]
  )
  const prototype = useMemo(() => {
    if (fullPrototype === undefined || versions === undefined || state.version === undefined) {
      return fullPrototype
    }
    return {
      ...fullPrototype,
      screens: statesForVersion(fullPrototype.screens, versions, state.version),
      annotations: fullPrototype.annotations.filter(note => listedIn(versions, state.version, note)),
    }
  }, [fullPrototype, versions, state.version])
  // Chips only in All: with a version picked, everything listed belongs to it.
  const chipVersions = state.version === undefined ? versions : undefined
  const screenMissing =
    screen === undefined || versions === undefined ? undefined : outOfVersion(versions, state.version, screen)
  const [toast, setToast] = useState<string | undefined>(undefined)
  const dismissToast = useCallback(() => setToast(undefined), [])

  /**
   * Whether a link may open a state. One outside the picked version does not open: the toast says
   * which version has it.
   */
  const canOpen = useCallback(
    (screenId: string, variant: string | undefined) => {
      if (fullPrototype === undefined || versions === undefined) {
        return true
      }
      const target = resolveScreen(fullPrototype, { screenId, variant: variant ?? DEFAULT_VARIANT })
      const missing = target === undefined ? undefined : outOfVersion(versions, state.version, target)
      if (missing === undefined) {
        return true
      }
      setToast(linkToastText(missing))
      return false
    },
    [fullPrototype, versions, state.version]
  )

  const [viewportOverride, setViewportOverride] = useState<ScreenViewport | undefined>(undefined)
  // The device toolbar's frame and zoom, remembered between visits in this browser.
  const [device, setDevice] = useState<DeviceSettings>(readDeviceSettings)
  useEffect(() => writeDeviceSettings(device), [device])
  const deviceFrame = device.frame
  const setDeviceFrame = (frame: DeviceFrame | undefined) => setDevice(current => ({ ...current, frame }))

  // `undefined` when not presenting. The viewer's own way in keeps the frame; `?present=fill` fills the window.
  const [presenting, setPresentingState] = useState(() => presentModeIn(window.location.search))
  const setPresenting = useCallback((mode: PresentMode | undefined) => {
    setPresentingState(mode)
    writePresenting(mode)
  }, [])
  const [embedded] = useState(() => embeddedIn(window.location.search))
  const stopPresenting = useCallback(() => setPresenting(undefined), [setPresenting])
  const visibleBox = useVisibleBox()
  const [stageRef, stageSize] = useElementSize<HTMLElement>()

  // On a phone the header is two rows of icons, a panel covers the viewer, and one panel shuts the other.
  const mobile = useIsMobile()
  // The panels open as they were left, so the reload that follows a changed file keeps them.
  const [rememberedPanels] = useState(readPanelMemory)
  const { toggles, toggle, setToggle, widePanels } = useViewToggles(
    {
      ...(rememberedPanels.screens === undefined ? {} : { screens: rememberedPanels.screens }),
      ...(rememberedPanels.doc === undefined ? {} : { doc: rememberedPanels.doc }),
    },
    mobile
  )
  const [selectedNoteId, setSelectedNoteId] = useState<string | undefined>(undefined)
  const [hoveredPath, setHoveredPath] = useState<string | undefined>(undefined)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [composing, setComposing] = useState<'new' | Annotation | undefined>(undefined)
  // Set as the comment form is opened to be typed in, until the form has put the cursor in its Title.
  const [focusTitle, setFocusTitle] = useState(false)
  const onTitleFocused = useCallback(() => setFocusTitle(false), [])
  const drafts = useCommentDrafts()
  // An unsaved comment being gone back to, and the view it is on: showing that view clears the form.
  const reopening = useRef<{ revision: string; composing: 'new' | Annotation } | undefined>(undefined)
  const [author, setAuthor] = useState(rememberedAuthor)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | undefined>(undefined)
  const [naming, setNaming] = useState(false)
  const [namingError, setNamingError] = useState<string | undefined>(undefined)

  const frameRef = useRef<HTMLDivElement>(null)
  // On the canvas the picked frame's screen is what the tree reads and Inspect picks in; the canvas
  // says which element that is as the frame is drawn, and the count makes the hooks read it again.
  const canvasMountRef = useRef<HTMLElement | null>(null)
  const [canvasMount, setCanvasMount] = useState(0)
  const onInspectRoot = useCallback((mount: HTMLElement | null) => {
    if (canvasMountRef.current !== mount) {
      canvasMountRef.current = mount
      setCanvasMount(count => count + 1)
    }
  }, [])
  const inspectRef: RefObject<HTMLElement | null> = toggles.canvas ? canvasMountRef : frameRef
  // The stage leaves the DOM while the canvas is open, so what was measured on it has to go too.
  const stage = presenting !== undefined ? 'present' : toggles.canvas ? `canvas:${canvasMount}` : 'stage'
  const revision = `${state.slug}/${state.current.screenId}/${state.current.variant}/${stage}`
  const probed = useFlowLinks(prototype, toggles.canvas, runtimeVersion)
  // A link to a state outside the version draws no arrow, rather than one to a missing card.
  const flow = useMemo(() => {
    if (fullPrototype === undefined || versions === undefined || state.version === undefined) {
      return probed
    }
    const linksByNode = new Map<FlowNodeKey, ScreenLinks>()
    for (const [key, links] of probed.linksByNode) {
      linksByNode.set(key, {
        ...links,
        links: links.links.filter(link => {
          if (link.kind !== 'screen') {
            return true
          }
          const target = resolveScreen(fullPrototype, {
            screenId: link.screenId,
            variant: link.variant ?? DEFAULT_VARIANT,
          })
          return target === undefined || listedIn(versions, state.version, target)
        }),
      })
    }
    return { ...probed, linksByNode }
  }, [probed, fullPrototype, versions, state.version])
  // How the canvas opens: `v` centres it on the screen open now; `f`, the old flow map key, fits it all.
  const [canvasOpening, setCanvasOpening] = useState<'fit' | 'selection'>('selection')
  const [panelTab, setPanelTab] = useState<PanelTab>(rememberedPanels.tab ?? 'doc')
  // What a phone's panels are doing is not remembered: they always start shut.
  useEffect(() => {
    writePanelMemory({ ...widePanels, tab: panelTab })
  }, [widePanels, panelTab])
  // Turning Inspect on, from any button or key, opens the Dev tab, which is where a picked element
  // is explained; a comment being written keeps its tab. Turning it off closes the panel again when
  // the Dev tab is what it shows, and leaves any other tab open. On a phone the panel would cover
  // the screen there is an element to pick on, so it shuts instead, turned to the Dev tab for later.
  const wasInspecting = useRef(toggles.inspect)
  useEffect(() => {
    if (toggles.inspect && !wasInspecting.current && composing === undefined) {
      setToggle('doc', !mobile)
      setPanelTab('dev')
    }
    if (!toggles.inspect && wasInspecting.current && panelTab === 'dev') {
      setToggle('doc', false)
    }
    wasInspecting.current = toggles.inspect
  }, [toggles.inspect, composing, panelTab, setToggle, mobile])

  const notes: NumberedAnnotation[] = useMemo(() => {
    if (prototype === undefined) {
      return []
    }
    return annotationsForScreen(prototype.annotations, state.current.screenId).map((note, index) => ({
      ...note,
      number: index + 1,
    }))
  }, [prototype, state.current.screenId])

  // The canvas's comments, screen by screen, numbered as its pins are.
  const canvasComments: CommentGroup[] = useMemo(() => {
    if (prototype === undefined) {
      return []
    }
    return distinctScreens(prototype).map(candidate => ({
      title: candidate.title,
      notes: annotationsForScreen(prototype.annotations, candidate.id).map((note, index) => ({
        ...note,
        number: index + 1,
      })),
    }))
  }, [prototype])
  const canvasShareRef = useRef<CanvasShareHandle | null>(null)

  const noteCountByScreen = useMemo(() => {
    const counts = new Map<string, number>()
    if (prototype !== undefined) {
      for (const candidate of distinctScreens(prototype)) {
        counts.set(candidate.id, annotationsForScreen(prototype.annotations, candidate.id).length)
      }
    }
    return counts
  }, [prototype])

  const tree = useComponentTree(inspectRef, revision)
  const targets = useMemo(() => notes.map(note => note.target), [notes])
  const rects = useAnchorRects(inspectRef, targets, tree, revision)
  const unanchored = useMemo(
    () => new Set(notes.filter(note => !rects.has(note.target)).map(note => note.id)),
    [notes, rects]
  )
  const storybook = useStorybookLinks(storybookOptions)
  // The URL holds the pick, so it resolves against whatever tree the screen turns out to have —
  // on this render, or on the one after a link is opened cold.
  const selectedPath = useMemo(
    () => (state.component === undefined ? undefined : resolveComponentSelector(tree, state.component)),
    [tree, state.component]
  )
  const picked = useMemo(() => {
    const node = selectedPath === undefined ? undefined : tree.nodeByPath.get(selectedPath)
    if (node === undefined) {
      return undefined
    }
    const element = tree.elementByPath.get(node.path)
    return {
      target: componentSelector(tree, node),
      // An element the screen already names needs no new one; one the stamp reached can be given one.
      source: node.anchorId === undefined ? (element?.getAttribute(SOURCE_ATTRIBUTE) ?? undefined) : undefined,
      suggestedName: suggestAnchorId(node.label, element?.textContent ?? ''),
    }
  }, [tree, selectedPath])
  const pickedTarget = picked?.target
  // The comment being written, or the one the Comments tab offers to write on the picked component.
  const draftPlace: DraftPlace = {
    slug: state.slug,
    ...state.current,
    ...(composing === undefined || composing === 'new'
      ? { target: pickedTarget ?? '' }
      : { target: composing.target, noteId: composing.id }),
  }
  const openDraftKey = draftKey(draftPlace)

  // A link can name a component this screen does not have: the screen changed, or the link is old.
  const missingComponent =
    state.component !== undefined && selectedPath === undefined && tree.roots.length > 0 ? state.component : undefined
  const selectedElement = selectedPath === undefined ? undefined : tree.elementByPath.get(selectedPath)
  const hoveredElement = hoveredPath === undefined ? undefined : tree.elementByPath.get(hoveredPath)
  const inspectRects = useInspectRects(inspectRef, selectedElement, hoveredElement, revision)

  // Measuring: Alt held, or Measure on, measures from the picked element to the hovered one, or
  // shows the hovered one's own spacing when nothing is picked.
  const altHeld = useKeyHeld('Alt')
  const [measureOn, setMeasureOn] = useState(false)
  const measuring = altHeld || measureOn
  const measurements = useMemo(
    () =>
      measuring &&
      inspectRects.selected !== undefined &&
      inspectRects.hovered !== undefined &&
      hoveredPath !== selectedPath
        ? measureBetween(inspectRects.selected, inspectRects.hovered)
        : [],
    [measuring, inspectRects, hoveredPath, selectedPath]
  )
  const spacing =
    measuring &&
    inspectRects.selected === undefined &&
    inspectRects.hovered !== undefined &&
    hoveredElement !== undefined
      ? { rect: inspectRects.hovered, model: boxModel(getComputedStyle(hoveredElement)) }
      : undefined

  const selectPath = useCallback(
    (path: string | undefined) => {
      const node = path === undefined ? undefined : tree.nodeByPath.get(path)
      session.pickComponent(node === undefined ? undefined : componentSelector(tree, node))
      if (path === undefined) {
        return
      }
      // Open whatever the person had collapsed above the row, so the pick is visible.
      setCollapsed(current => {
        const next = new Set(current)
        for (const ancestor of ancestorPaths(path)) {
          next.delete(ancestor)
        }
        return next
      })
    },
    [tree, session.pickComponent]
  )

  /**
   * Gives the picked element a semantic id of its own. The screen file changes, so the screen
   * reloads with the element named; pointing the pick at the new id keeps the link durable.
   */
  const pickComponent = useCallback(
    (element: Element) => {
      const path = nearestNodePath(tree, element)
      if (path !== undefined) {
        selectPath(path)
      }
    },
    [tree, selectPath]
  )

  const hoverComponent = useCallback(
    (element: Element | undefined) => {
      setHoveredPath(element === undefined ? undefined : nearestNodePath(tree, element))
    },
    [tree]
  )

  // Presenting shows the screen as the app would: clicks navigate, nothing is picked.
  useInspectMode({
    frameRef: inspectRef,
    enabled: toggles.inspect && presenting === undefined,
    onPick: pickComponent,
    onHover: hoverComponent,
  })

  /** Writes one change to a prototype's annotations.json and holds the file the server answers with. */
  const writeEdit = useCallback(
    async (slug: string, edit: AnnotationEdit) => {
      const notes = await saveAnnotationEdit(slug, edit)
      if (edit.op === 'delete') {
        drafts.remove(draftKey({ slug, screenId: '', target: '', noteId: edit.id }))
      }
      // The server answers with the file as it now stands, so the panel shows what was written.
      setPrototypes(current =>
        current.map(candidate => (candidate.slug === slug ? { ...candidate, annotations: notes } : candidate))
      )
    },
    [drafts]
  )

  const applyEdit = useCallback(
    async (edit: AnnotationEdit, savedDraftKey?: string) => {
      if (prototype === undefined) {
        return
      }
      setSaving(true)
      setSaveError(undefined)
      try {
        await writeEdit(prototype.slug, edit)
        if (savedDraftKey !== undefined) {
          drafts.remove(savedDraftKey)
        }
        setComposing(undefined)
      } catch (thrown) {
        setSaveError(thrown instanceof Error ? thrown.message : String(thrown))
      } finally {
        setSaving(false)
      }
    },
    [prototype, writeEdit, drafts]
  )

  const saveComment = useCallback(
    (draft: CommentDraft) => {
      if (prototype === undefined || composing === undefined) {
        return
      }
      const target = composing === 'new' ? pickedTarget : composing.target
      if (target === undefined) {
        return
      }
      // A new comment on an element with no id of its own names it as it saves, unless the name
      // was cleared: then the comment is pinned by position and the screen is left alone.
      const source = composing === 'new' ? picked?.source : undefined
      const newName = source === undefined ? undefined : chosenName(draft)

      try {
        window.localStorage.setItem(AUTHOR_KEY, draft.author)
      } catch {
        // A browser that refuses storage still saves the comment; only the name is forgotten.
      }
      setAuthor(draft.author)

      const taken = (fullPrototype ?? prototype).annotations.map(note => note.id)
      const note: Annotation = {
        id: composing === 'new' ? annotationId(draft.title, taken) : composing.id,
        // An edit keeps the versions the note was written for.
        ...(composing === 'new' || composing.since === undefined ? {} : { since: composing.since }),
        ...(composing === 'new' || composing.until === undefined ? {} : { until: composing.until }),
        target,
        screen: state.current.screenId,
        kind: draft.kind,
        title: draft.title.trim(),
        ...(draft.body.trim() === '' ? {} : { body: draft.body.trim() }),
        ...(draft.author.trim() === '' ? {} : { author: draft.author.trim() }),
        status: composing === 'new' ? 'open' : (composing.status ?? 'open'),
      }
      void (async () => {
        // The name goes into the screen first, so the comment can point at it rather than at a
        // path through the tree. A screen that refuses the edit keeps the comment unsaved and says
        // why, rather than leaving a comment pinned to a name that is not there.
        if (source !== undefined && newName !== undefined) {
          setSaving(true)
          try {
            await nameElement(source, newName)
          } catch (thrown) {
            setSaveError(thrown instanceof Error ? thrown.message : String(thrown))
            setSaving(false)
            return
          }
        }
        await applyEdit({ op: 'save', note: { ...note, target: newName ?? target } }, openDraftKey)
      })()
    },
    [applyEdit, composing, openDraftKey, picked, pickedTarget, prototype, fullPrototype, state.current.screenId]
  )

  /**
   * Saves how the canvas is arranged. The file the server wrote is the one the viewer now holds, so
   * the problem lines about the old file go with it.
   */
  const toggleCollapsed = useCallback((path: string) => {
    setCollapsed(current => {
      const next = new Set(current)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  }, [])

  const canvasOpen = useRef(toggles.canvas)
  canvasOpen.current = toggles.canvas

  // Back on the stage, the next `v` opens the canvas on the screen again.
  useEffect(() => {
    if (!toggles.canvas) {
      setCanvasOpening('selection')
    }
  }, [toggles.canvas])

  // A picked note stays while its prototype is open and its screen on stage, so a handler can show a
  // screen and pick one of its notes in one go. Note ids repeat between prototypes, so another
  // prototype always drops the pick, however it was opened: the picker, a link, or the address.
  // A hover belongs to the tree it was made in.
  const lastSlug = useRef(state.slug)
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect runs to clear this state whenever `revision` changes.
  useEffect(() => {
    const samePrototype = lastSlug.current === state.slug
    lastSlug.current = state.slug
    setSelectedNoteId(current => (samePrototype && notes.some(note => note.id === current) ? current : undefined))
    setHoveredPath(undefined)
    setComposing(reopening.current?.revision === revision ? reopening.current.composing : undefined)
    reopening.current = undefined
    setFocusTitle(false)
    setSaveError(undefined)
    setNamingError(undefined)
  }, [revision])

  // What the viewer can be made to do, filled in on every render below. The buttons, the keys and the
  // project's tabs all call these, so each control has one handler. `labActions` forwards to the
  // latest render's, keeping one identity for the keys' listener and the tabs.
  const latestActions = useRef<PrototypeLabActions | null>(null)
  const labActions = useMemo(() => forwardActions(latestActions), [])
  // A tab left out is listed in the Problems tab, beside what is wrong with the prototype's own files.
  const { tabs: customTabs, problems: tabProblems } = useMemo(() => usableTabs(givenTabs), [givenTabs])
  // A remembered tab the project has since removed would leave the panel blank; show the doc instead.
  useEffect(() => {
    const known =
      (BUILT_IN_PANEL_TABS as readonly string[]).includes(panelTab) || customTabs.some(tab => tab.id === panelTab)
    if (!known) {
      setPanelTab('doc')
    }
  }, [panelTab, customTabs])

  const canPresent = screen !== undefined
  const presentingScreen = presenting !== undefined && canPresent
  const ready = prototype !== undefined
  useEffect(() => {
    if (!ready) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target !== null && target.closest('input, textarea, select, [contenteditable]') !== null
      if (event.metaKey || event.ctrlKey || typing) {
        return
      }
      // Presenting takes only Esc, and not one the screen used to close its own dialog or menu.
      if (presentingScreen) {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          labActions.stopPresenting()
        }
        return
      }
      const named = TOGGLE_KEYS[event.key]
      if (named !== undefined) {
        labActions.toggle(named)
      }
      if (event.key === 'a' && canvasOpen.current) {
        labActions.toggle('arrows')
      }
      if (event.key === 'f') {
        labActions.openFlow()
      }
      if (event.key === 'p') {
        labActions.present()
      }
      if (event.key === 'm') {
        labActions.toggleMeasure()
      }
      if (event.key === 'Escape') {
        labActions.selectNote(undefined)
        labActions.pickComponent(undefined)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [labActions, presentingScreen, ready])

  if (prototype === undefined || fullPrototype === undefined) {
    return <EmptyLab />
  }

  // The frame takes the default viewport's size (the switcher's pick, or the screen's own) until the
  // device toolbar sets one; then the viewport is the one that size's width belongs to.
  // A phone has no switcher, and stands as though Mobile were picked in it: a desktop screen shrunk
  // to a phone's width cannot be read. Custom size still sets any other size there.
  const viewportPick = mobile ? 'mobile' : viewportOverride
  const defaultViewport = viewportPick ?? screen?.viewport ?? 'desktop'
  const chosenViewport = deviceFrame === undefined ? viewportPick : viewportOfWidth(deviceFrame.width)
  const viewport = chosenViewport ?? defaultViewport
  const defaultFrameSize = { width: VIEWPORT_WIDTH[defaultViewport], height: FRAME_HEIGHT[defaultViewport] }
  const defaultName = `${VIEWPORT_LABEL[defaultViewport]} default`
  const frameSize = deviceFrame ?? defaultFrameSize
  // An on-screen keyboard covers the stage without changing the zoom, so typing never shrinks the screen.
  const keyboardInset = Math.max(0, window.innerHeight - visibleBox.height)
  const scale = frameScale(device.zoom, fitScale(stageSize, frameSize, keyboardInset))

  const navigation: ScreenNavigation = {
    screenId: state.current.screenId,
    variant: state.current.variant,
    goToScreen: (screenId, options) => {
      if (!canOpen(screenId, options?.variant)) {
        return
      }
      setToggle('canvas', false)
      session.goToScreen(screenId, options)
    },
    back: session.back,
    canGoBack: session.canGoBack,
    showHotspots: toggles.hotspots,
    ...(runtimeVersion === undefined ? {} : { version: runtimeVersion }),
  }

  // The outlines and measurements drawn over the screen being inspected, on the stage or the canvas.
  const pickedNode = selectedPath === undefined ? undefined : tree.nodeByPath.get(selectedPath)
  const inspectOverlay = (
    <>
      <InspectOverlay
        {...inspectRects}
        {...(selectedPath === undefined ? {} : { label: pickedNode?.label ?? selectedPath })}
        {...(pickedTarget === undefined || !canEditAnnotations() ? {} : { onComment: labActions.composeComment })}
      />
      {(measurements.length > 0 || spacing !== undefined) && (
        <MeasureOverlay measurements={measurements} {...(spacing === undefined ? {} : { spacing })} />
      )}
    </>
  )
  // What the Share button captures: the screen on the stage, or every frame of the canvas.
  // Named as the tree names it, "Button #book-follow-up", so the share says which button.
  const pickedLabel =
    selectedPath === undefined
      ? undefined
      : pickedNode === undefined
        ? selectedPath
        : `${pickedNode.label}${pickedNode.anchorId === undefined ? '' : ` #${pickedNode.anchorId}`}`
  const shareView: ShareView | undefined = toggles.canvas
    ? {
        kind: 'canvas',
        subject: 'Canvas',
        ...(pickedLabel === undefined ? {} : { component: pickedLabel }),
        comments: canvasComments,
        previewElement: () => canvasShareRef.current?.viewport() ?? null,
        capture: () => {
          const canvas = canvasShareRef.current
          if (canvas === null) {
            return Promise.reject(new Error('The canvas is not on show.'))
          }
          return canvas.capture()
        },
      }
    : screen === undefined || screenMissing !== undefined
      ? undefined
      : {
          kind: 'screen',
          subject: screen.variant === DEFAULT_VARIANT ? screen.title : `${screen.title} · ${screen.variantLabel}`,
          ...(pickedLabel === undefined ? {} : { component: pickedLabel }),
          comments: [{ notes }],
          previewElement: () => frameRef.current,
          capture: async () => {
            const frame = frameRef.current
            if (frame === null) {
              throw new Error('There is no screen on show.')
            }
            return { element: frame, width: frame.offsetWidth, height: frame.offsetHeight }
          },
        }
  // A share always carries its comments' pins, so they are drawn for it if they are hidden.
  const captureView = async (view: ShareView): Promise<CapturedShare> => {
    const showPins = !toggles.notes
    if (showPins) {
      setToggle('notes', true)
      await nextPaint()
      await nextPaint()
    }
    try {
      return await captureShare(prototype, view)
    } finally {
      if (showPins) {
        setToggle('notes', false)
      }
    }
  }
  // What the viewer's own buttons offer only under the dev server, or with a bucket set up, the API
  // refuses in the same places.
  const canEdit = canEditAnnotations()
  const canUploadShare = canEdit && shareStatus?.upload === true
  const requireDevServer = (what: string) => {
    if (!canEdit) {
      throw new Error(`prototype-lab: ${what} needs the dev server; a built copy cannot write files.`)
    }
  }
  const requireShareView = (): ShareView => {
    if (shareView === undefined) {
      throw new Error('prototype-lab: there is nothing on show to share.')
    }
    return shareView
  }

  const actions: PrototypeLabActions = {
    openPrototype: slug => {
      setViewportOverride(undefined)
      session.openPrototype(slug)
    },
    goToScreen: navigation.goToScreen,
    showScreen: (screenId, variant = DEFAULT_VARIANT) => session.showScreen(screenId, variant),
    selectVariant: session.selectVariant,
    back: navigation.back,
    restart: session.restart,
    pickVersion: session.pickVersion,
    pickComponent: session.pickComponent,
    toggle: name => {
      toggle(name)
      // Showing the comments opens the list of them too. Hiding them leaves the panel as it is. On a
      // phone the list would cover the pins just shown, so the panel only turns to it.
      if (name === 'notes' && !toggles.notes) {
        if (mobile) {
          setPanelTab('notes')
        } else {
          actions.openTab('notes')
        }
      }
    },
    setToggle,
    openFlow: () => {
      if (toggles.canvas && toggles.arrows) {
        setToggle('canvas', false)
        return
      }
      setCanvasOpening('fit')
      setToggle('arrows', true)
      setToggle('canvas', true)
    },
    toggleMeasure: () => setMeasureOn(on => !on),
    openTab: id => {
      setPanelTab(id)
      setToggle('doc', true)
    },
    selectNote: setSelectedNoteId,
    composeComment: () => {
      requireDevServer('Writing a comment')
      if (pickedTarget === undefined) {
        throw new Error('prototype-lab: pick a component before composing a comment on it.')
      }
      setComposing('new')
      setFocusTitle(true)
      setPanelTab('notes')
      setToggle('doc', true)
    },
    setViewport: next => {
      setViewportOverride(next)
      setDeviceFrame(undefined)
    },
    setDeviceFrame,
    setZoom: zoom => setDevice(current => ({ ...current, zoom })),
    present: (mode = 'frame') => {
      if (canPresent) {
        setPresenting(mode)
      }
    },
    stopPresenting,
    showToast: setToast,
    saveAnnotation: async note => {
      requireDevServer('Saving a comment')
      await writeEdit(prototype.slug, { op: 'save', note })
    },
    deleteAnnotation: async id => {
      requireDevServer('Deleting a comment')
      await writeEdit(prototype.slug, { op: 'delete', id })
    },
    nameComponent: async id => {
      requireDevServer('Naming a component')
      const source = picked?.source
      if (source === undefined) {
        throw new Error('prototype-lab: pick a component that has no id of its own before naming it.')
      }
      setNaming(true)
      setNamingError(undefined)
      try {
        await nameElement(source, id)
        // The screen reloads with the element named; pointing the pick at the new id keeps the link durable.
        session.pickComponent(id)
      } catch (thrown) {
        setNamingError(thrown instanceof Error ? thrown.message : String(thrown))
        throw thrown
      } finally {
        setNaming(false)
      }
    },
    saveCanvas: async canvas => {
      requireDevServer('Arranging the canvas')
      await saveCanvasFile(prototype.slug, canvas)
      // The file the server wrote is the one the viewer now holds, so the problems about the old one go.
      setPrototypes(current =>
        current.map(candidate =>
          candidate.slug === prototype.slug
            ? { ...candidate, canvas, issues: candidate.issues.filter(issue => !issue.startsWith('canvas.json:')) }
            : candidate
        )
      )
    },
    downloadPng: async () => {
      const frame = inspectRef.current
      if (frame === null) {
        throw new Error('There is no screen on show.')
      }
      await exportPng(frame, pngFileName(prototype.slug, state.current.screenId, state.current.variant))
    },
    downloadShare: async () => {
      await downloadShare(prototype.slug, await captureView(requireShareView()))
    },
    uploadShare: async () => {
      if (!canUploadShare) {
        throw new Error('prototype-lab: uploading a share needs the dev server and a bucket set up for it.')
      }
      return uploadShare(prototype.slug, await captureView(requireShareView()))
    },
    screenElement: () => inspectRef.current,
  }
  latestActions.current = actions
  const labApi: PrototypeLabApi = {
    prototypes,
    prototype: fullPrototype,
    versionPrototype: prototype,
    screen,
    screenId: state.current.screenId,
    variant: state.current.variant,
    component: state.component,
    componentTree: tree,
    version: state.version,
    canGoBack: session.canGoBack,
    toggles,
    measuring,
    panelTab,
    viewport,
    deviceFrame,
    zoom: device.zoom,
    presenting,
    notes,
    selectedNoteId,
    canEdit,
    canUploadShare,
    ...labActions,
  }

  const shareButton =
    shareView === undefined ? undefined : (
      <ShareButton
        subject={shareView.subject}
        {...(shareView.component === undefined ? {} : { component: shareView.component })}
        commentCount={shareView.comments.reduce((count, group) => count + group.notes.length, 0)}
        {...(shareStatus === undefined || !canEditAnnotations() ? {} : { status: shareStatus })}
        onUpload={actions.uploadShare}
        onDownload={actions.downloadShare}
      />
    )

  const unsavedDraft = drafts.get(openDraftKey)?.draft

  // On a phone an open panel covers the header and the stage, which are out of reach until it shuts.
  const covered = mobile && (toggles.screens || toggles.doc)
  /** Picking a screen in a phone's panel shuts the panel, so the screen picked is what shows. */
  const closeCoveringPanel = () => {
    if (mobile) {
      setToggle('screens', false)
    }
  }

  /** Goes back to where an unsaved comment was written and opens it, or undefined if that is gone. */
  const continueDraft = (comment: UnsavedComment): (() => void) | undefined => {
    const { slug, screenId, variant, target, noteId } = comment
    const itsPrototype = prototypes.find(candidate => candidate.slug === slug)
    const itsScreen = itsPrototype?.screens.some(candidate => candidate.id === screenId)
      ? resolveScreen(itsPrototype, { screenId, variant })
      : undefined
    const note = itsPrototype?.annotations.find(candidate => candidate.id === noteId)
    if (itsPrototype === undefined || itsScreen === undefined || (noteId !== undefined && note === undefined)) {
      return undefined
    }
    return () => {
      const next = note ?? 'new'
      if (slug !== state.slug) {
        actions.openPrototype(slug)
      } else if (outOfVersion(itsPrototype.doc.versions ?? [], state.version, itsScreen) !== undefined) {
        session.pickVersion(undefined)
      }
      setToggle('canvas', false)
      session.showScreen(screenId, itsScreen.variant)
      session.pickComponent(target)
      setComposing(next)
      const itsRevision = `${slug}/${screenId}/${itsScreen.variant}/stage`
      reopening.current = itsRevision === revision ? undefined : { revision: itsRevision, composing: next }
    }
  }
  const pending = drafts
    .all()
    // The one open in the form is not listed under it as well.
    .filter(comment => composing === undefined || draftKey(comment) !== openDraftKey)
    .map((comment): PendingComment => {
      const itsPrototype = prototypes.find(candidate => candidate.slug === comment.slug)
      const itsScreen = itsPrototype?.screens.find(candidate => candidate.id === comment.screenId)
      const screenName = itsScreen?.title ?? comment.screenId
      const onContinue = continueDraft(comment)
      return {
        key: draftKey(comment),
        title: comment.draft.title,
        body: comment.draft.body,
        editing: comment.noteId !== undefined,
        place: comment.slug === state.slug ? screenName : `${itsPrototype?.doc.title ?? comment.slug} · ${screenName}`,
        target: comment.target,
        ...(onContinue === undefined ? {} : { onContinue }),
        onDiscard: () => drafts.remove(draftKey(comment)),
      }
    })
  const pickedStory =
    pickedNode?.kind === 'component' ? findStorybookLink(storybook.links, pickedNode.label) : undefined
  const devPanel = (
    <DevPanel
      {...(selectedElement === undefined ? {} : { element: selectedElement })}
      {...(inspectRef.current === null ? {} : { frame: inspectRef.current })}
      {...(pickedNode === undefined ? {} : { label: pickedNode.label })}
      {...(pickedTarget === undefined ? {} : { selector: pickedTarget })}
      {...(pickedNode?.anchorId === undefined ? {} : { anchorId: pickedNode.anchorId })}
      {...(pickedStory === undefined ? {} : { storybookLink: pickedStory })}
      canOpenSource={canEditAnnotations()}
      inspecting={toggles.inspect}
      onToggleInspect={() => actions.toggle('inspect')}
      measuring={measuring}
      onToggleMeasure={actions.toggleMeasure}
      measurements={measurements}
      onDownloadScreen={actions.downloadPng}
    />
  )

  if (presentingScreen) {
    return (
      <>
        <ViewerToast message={toast} onDismiss={dismissToast} />
        <PresentingStage box={visibleBox} size={presenting === 'fill' ? undefined : frameSize} onExit={stopPresenting}>
          {screenMissing === undefined ? (
            <PrototypeRuntime value={{ ...navigation, showHotspots: false }}>
              <screen.Component />
            </PrototypeRuntime>
          ) : (
            <VersionPlaceholder
              name={`${screen.title} · ${screen.variantLabel}`}
              missing={screenMissing}
              onSwitch={session.pickVersion}
            />
          )}
        </PresentingStage>
      </>
    )
  }

  return (
    <VersionProvider value={runtimeVersion}>
      <div
        className='fixed inset-x-0 flex flex-col bg-muted'
        style={{ top: visibleBox.top, height: visibleBox.height }}
      >
        <ViewerToast message={toast} onDismiss={dismissToast} />
        <ViewerHeader
          prototypes={prototypes}
          slug={prototype.slug}
          onOpenPrototype={actions.openPrototype}
          {...(viewportSwitcher ? { viewport, onViewportChange: actions.setViewport } : {})}
          toggles={toggles}
          onToggle={actions.toggle}
          noteCount={notes.length}
          canGoBack={session.canGoBack}
          onBack={actions.back}
          onRestart={actions.restart}
          device={{
            frame: deviceFrame,
            onFrame: actions.setDeviceFrame,
            defaultSize: defaultFrameSize,
            defaultName,
            zoom: device.zoom,
            onZoom: actions.setZoom,
          }}
          {...(canPresent ? { onPresent: () => actions.present() } : {})}
          {...(versions === undefined ? {} : { versions })}
          {...(state.version === undefined ? {} : { version: state.version })}
          onVersionChange={actions.pickVersion}
          {...(player === undefined ? {} : { playerHref: playerHrefFrom(player, window.location.search) })}
          share={shareButton}
          embedded={embedded}
          inert={covered}
        />

        <div className='flex min-h-0 flex-1'>
          <SlidePanel
            open={toggles.screens}
            side='left'
            widthClass='w-64'
            animate={!toggles.canvas}
            title='Screens and components'
            onClose={() => setToggle('screens', false)}
          >
            <ViewerSidebar
              prototype={prototype}
              screenId={state.current.screenId}
              variant={state.current.variant}
              noteCountByScreen={noteCountByScreen}
              onSelectScreen={screenId => {
                // On the canvas, picking a screen in the list picks its frame and stays on the canvas.
                if (toggles.canvas) {
                  session.showScreen(screenId, DEFAULT_VARIANT)
                } else {
                  navigation.goToScreen(screenId)
                }
                closeCoveringPanel()
              }}
              onSelectVariant={variant => {
                session.selectVariant(variant)
                closeCoveringPanel()
              }}
              {...(chipVersions === undefined ? {} : { chipVersions })}
              components={{
                tree,
                ...(selectedPath === undefined ? {} : { selectedPath }),
                ...(hoveredPath === undefined ? {} : { hoveredPath }),
                collapsed,
                onSelect: selectPath,
                onHover: setHoveredPath,
                onToggle: toggleCollapsed,
                storybookLinks: storybook.links,
                storybookStatus: storybook.status,
                storybookUrl: storybook.url,
                ...(missingComponent === undefined ? {} : { missingComponent }),
                ...(picked?.source === undefined || !canEditAnnotations()
                  ? {}
                  : { suggestedName: picked.suggestedName }),
                // The form shows the error the action rejects with.
                onName: id => void actions.nameComponent(id).catch(() => undefined),
                naming,
                ...(namingError === undefined ? {} : { namingError }),
              }}
            />
          </SlidePanel>

          <main
            ref={stageRef}
            inert={covered}
            className={cn(
              'flex min-h-0 flex-1',
              // The frame centres itself with auto margins, which, unlike `justify-center`, leave a
              // frame wider than the stage scrollable from its left edge. The padding holds the
              // caption above the frame and the handles on its right and bottom; a phone keeps only
              // as much as those need.
              toggles.canvas
                ? 'justify-center overflow-hidden'
                : cn('overflow-auto overscroll-contain', mobile ? 'pt-7 pr-5 pb-5 pl-2' : 'pt-8 pr-10 pb-10 pl-6')
            )}
          >
            {toggles.canvas ? (
              <CanvasView
                prototype={prototype}
                flow={flow}
                showHotspots={toggles.hotspots}
                showNotes={toggles.notes}
                arrows={toggles.arrows}
                onToggleArrows={() => actions.toggle('arrows')}
                {...(deviceFrame !== undefined
                  ? { frameSize: deviceFrame }
                  : viewportPick === undefined
                    ? {}
                    : { frameSize: { width: VIEWPORT_WIDTH[viewportPick], height: FRAME_HEIGHT[viewportPick] } })}
                selectedKey={screen === undefined ? undefined : flowNodeKey(screen.id, screen.variant)}
                onSelect={session.showScreen}
                onOpen={(screenId, variant) => {
                  session.showScreen(screenId, variant)
                  setToggle('canvas', false)
                }}
                selectedNoteId={selectedNoteId}
                onPin={(screenId, variant, noteId) => {
                  actions.showScreen(screenId, variant)
                  actions.selectNote(noteId)
                  if (noteId !== undefined) {
                    actions.openTab('notes')
                  }
                }}
                opening={canvasOpening}
                canArrange={canEditAnnotations()}
                onArrange={actions.saveCanvas}
                canOpen={canOpen}
                inspecting={toggles.inspect}
                onInspectRoot={onInspectRoot}
                inspectOverlay={inspectOverlay}
                shareRef={canvasShareRef}
              />
            ) : screen === undefined ? (
              <p className='mx-auto self-center text-muted-foreground text-sm'>
                This prototype has no screens yet. The Problems tab lists what is missing.
              </p>
            ) : (
              <ResizableFrame
                size={frameSize}
                scale={scale}
                caption={frameCaption(frameSize, frameName(deviceFrame, defaultName.toLowerCase()), scale)}
                onResize={size => setDeviceFrame(size)}
                onReset={() => setDeviceFrame(undefined)}
              >
                <PrototypeFrame
                  viewport={viewport}
                  frameRef={frameRef}
                  size={frameSize}
                  inspecting={toggles.inspect}
                  overlay={
                    <>
                      {inspectOverlay}
                      {toggles.notes && (
                        <AnnotationOverlay
                          notes={notes}
                          rects={rects}
                          {...(selectedNoteId === undefined ? {} : { selectedId: selectedNoteId })}
                          onSelect={setSelectedNoteId}
                        />
                      )}
                    </>
                  }
                >
                  {screenMissing === undefined ? (
                    <PrototypeRuntime value={navigation}>
                      <screen.Component />
                    </PrototypeRuntime>
                  ) : (
                    <VersionPlaceholder
                      name={`${screen.title} · ${screen.variantLabel}`}
                      missing={screenMissing}
                      onSwitch={session.pickVersion}
                    />
                  )}
                </PrototypeFrame>
              </ResizableFrame>
            )}
          </main>

          <SlidePanel
            open={toggles.doc}
            side='right'
            widthClass='w-96'
            animate={!toggles.canvas}
            title='Docs and comments'
            onClose={() => setToggle('doc', false)}
          >
            <SidePanel
              prototype={
                tabProblems.length === 0
                  ? fullPrototype
                  : { ...fullPrototype, issues: [...fullPrototype.issues, ...tabProblems] }
              }
              tab={panelTab}
              onTabChange={setPanelTab}
              notes={notes}
              // The canvas does not measure the open screen's targets, so it reports none as missing.
              unanchored={toggles.canvas ? NONE_MISSING : unanchored}
              {...(selectedNoteId === undefined ? {} : { selectedId: selectedNoteId })}
              onSelect={setSelectedNoteId}
              {...(pickedTarget === undefined ? {} : { target: pickedTarget })}
              {...(picked?.source === undefined ? {} : { suggestedName: picked.suggestedName })}
              canEdit={canEditAnnotations()}
              {...(composing === undefined ? {} : { composing })}
              onCompose={setComposing}
              focusTitle={focusTitle}
              onTitleFocused={onTitleFocused}
              onCancelComment={() => {
                drafts.remove(openDraftKey)
                setComposing(undefined)
              }}
              {...(unsavedDraft === undefined ? {} : { unsavedDraft })}
              onDraftChange={draft =>
                draft === undefined ? drafts.remove(openDraftKey) : drafts.set({ ...draftPlace, draft })
              }
              pending={pending}
              onSave={saveComment}
              onDelete={note => void applyEdit({ op: 'delete', id: note.id })}
              onToggleResolved={note =>
                void applyEdit({
                  op: 'save',
                  note: { ...note, status: note.status === 'resolved' ? 'open' : 'resolved' },
                })
              }
              author={author}
              saving={saving}
              dev={devPanel}
              custom={{ tabs: customTabs, api: labApi }}
              {...(chipVersions === undefined ? {} : { chipVersions })}
              {...(saveError === undefined ? {} : { saveError })}
            />
          </SlidePanel>
        </div>
      </div>
    </VersionProvider>
  )
}
