import {
  ArrowLeft,
  Crosshair,
  type LucideIcon,
  MonitorPlay,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  RotateCcw,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useIsMobile } from '../hooks/use-is-mobile'
import type { ViewToggle, ViewToggles } from '../hooks/use-view-toggles'
import { VIEWPORT_LABEL } from '../lib/constants'
import type { Prototype, PrototypeVersion, ScreenViewport } from '../types'
import { Button, cn, SegmentedToggle } from '../ui'
import { DeviceMenu, type DeviceToolbarProps } from './device-toolbar'
import { PrototypePicker } from './prototype-picker'
import { VersionPicker } from './version-picker'
import { ViewMenu } from './view-menu'
import { VintaWordmark } from './vinta-wordmark'

const VIEWPORT_OPTIONS = (['mobile', 'tablet', 'desktop'] as const).map(value => ({
  value,
  label: VIEWPORT_LABEL[value],
}))

export interface ViewerHeaderProps {
  prototypes: readonly Prototype[]
  slug: string
  onOpenPrototype: (slug: string) => void
  /** The switcher shows only when both are given; a project that turns it off passes neither. */
  viewport?: ScreenViewport
  onViewportChange?: (viewport: ScreenViewport) => void
  toggles: ViewToggles
  onToggle: (name: ViewToggle) => void
  /** Shown beside Comments in the View menu. */
  noteCount: number
  canGoBack: boolean
  onBack: () => void
  onRestart: () => void
  /** The device list, size, rotate and zoom, under Custom size beside the viewport switcher. */
  device: DeviceToolbarProps
  /** Shows the screen alone, without the viewer; left out when there is no screen to show. */
  onPresent?: () => void
  /** The open prototype's versions. The version picker shows only when there are some. */
  versions?: readonly PrototypeVersion[]
  /** The picked version's id. Left out for All. */
  version?: string
  /** The guided tour player's address. The Tours link shows only when the project has built one. */
  playerHref?: string
  onVersionChange?: (version: string | undefined) => void
  /** The Share button, at the end of the row, before the doc panel's. */
  share?: ReactNode
  /** Leaves out the logo and the name, so the viewer reads as part of the app that embeds it. */
  embedded?: boolean
  /** Out of reach while a side panel covers the viewer, as it does on a phone. */
  inert?: boolean
}

/** A button's text, dropped on a window too narrow for it; the icon and tooltip stay. */
function Label({ children }: { children: string }) {
  return <span className='max-[1400px]:hidden!'>{children}</span>
}

export function ViewerHeader({
  prototypes,
  slug,
  onOpenPrototype,
  viewport,
  onViewportChange,
  toggles,
  onToggle,
  noteCount,
  canGoBack,
  onBack,
  onRestart,
  device,
  onPresent,
  versions = [],
  version,
  onVersionChange = () => {},
  playerHref,
  share,
  embedded = false,
  inert = false,
}: ViewerHeaderProps) {
  const mobile = useIsMobile()

  const screensButton = (
    <PanelButton
      open={toggles.screens}
      onToggle={() => onToggle('screens')}
      name='screens panel'
      OpenIcon={PanelLeftClose}
      ClosedIcon={PanelLeft}
    />
  )
  const docButton = (
    <PanelButton
      open={toggles.doc}
      onToggle={() => onToggle('doc')}
      name='doc panel'
      OpenIcon={PanelRightClose}
      ClosedIcon={PanelRight}
    />
  )
  const history = (
    <div className='flex items-center gap-1'>
      <Button variant='outline' size='icon-sm' aria-label='Back' title='Back' onClick={onBack} disabled={!canGoBack}>
        <ArrowLeft />
      </Button>
      <Button variant='ghost' size='icon-sm' aria-label='Restart' title='Restart' onClick={onRestart}>
        <RotateCcw />
      </Button>
    </div>
  )
  // Not on a phone, where the frame opens at the phone's size and Custom size sets any other.
  const viewportSwitcher = !mobile && viewport !== undefined && onViewportChange !== undefined && (
    <SegmentedToggle size='sm' options={VIEWPORT_OPTIONS} value={viewport} onValueChange={onViewportChange} />
  )
  const deviceMenu = <DeviceMenu {...device} />
  const viewMenu = (
    <ViewMenu
      toggles={toggles}
      onToggle={onToggle}
      noteCount={noteCount}
      {...(onPresent === undefined ? {} : { onPresent })}
    />
  )
  const inspectButton = (
    <Button
      variant={toggles.inspect ? 'light' : 'ghost'}
      size={mobile ? 'icon-sm' : 'sm'}
      aria-label='Inspect'
      title='Inspect'
      onClick={() => onToggle('inspect')}
    >
      <Crosshair />
      {!mobile && <Label>Inspect</Label>}
    </Button>
  )
  const toursLink = playerHref !== undefined && (
    <Button variant='ghost' size={mobile ? 'icon-sm' : 'sm'} asChild>
      <a
        href={playerHref}
        target='_blank'
        rel='noopener'
        aria-label='Tours'
        title='Tours: open the guided tour player in a new tab'
      >
        <MonitorPlay />
        {!mobile && <Label>Tours</Label>}
      </a>
    </Button>
  )

  if (mobile) {
    return (
      <>
        {/* Two rows of icons on a phone, each of which fits the narrowest one. The first has the logo
            in the middle, between the buttons of the panels that open from each side. The second is
            what to do with the screen: the way back on the left, and its size and what is drawn
            over it on the right. */}
        <header inert={inert} className='shrink-0 border-border border-b bg-card'>
          <div className='relative flex items-center gap-1 px-2 pt-2'>
            {screensButton}
            {!embedded && (
              // In the middle of the bar whatever is either side of it, and never in the way of a tap.
              <span className='pointer-events-none absolute inset-0 top-2 flex items-center justify-center'>
                <VintaWordmark className='h-[17px] w-auto text-primary' />
              </span>
            )}
            <span className='ml-auto'>{docButton}</span>
          </div>
          <div className='flex items-center gap-1 overflow-x-auto px-2 py-2 *:shrink-0'>
            {history}
            <div className='ml-auto flex items-center gap-1'>
              {deviceMenu}
              {viewMenu}
              {inspectButton}
              {toursLink}
              {share}
            </div>
          </div>
        </header>
        {/* Which prototype and version are open sits over the stage, as links: there is no room for
            their boxes in the bar. Each opens its list as a sheet. */}
        <nav
          aria-label='Prototype and version'
          inert={inert}
          // The stage keeps room above the screen; the canvas's own toolbar starts straight away.
          className={cn('flex shrink-0 items-center gap-2 px-3 pt-1', toggles.canvas && 'pb-1')}
        >
          <span className='flex min-w-0'>
            <PrototypePicker prototypes={prototypes} slug={slug} onOpenPrototype={onOpenPrototype} link />
          </span>
          {versions.length > 0 && (
            <>
              <span aria-hidden='true' className='shrink-0 text-muted-foreground text-sm'>
                /
              </span>
              <span className='flex min-w-0 max-w-[40%] shrink-0'>
                <VersionPicker versions={versions} selected={version} onSelect={onVersionChange} link />
              </span>
            </>
          )}
        </nav>
      </>
    )
  }

  return (
    // One row always: a narrower window drops the labels first, then the title and the size fields,
    // and a window narrower still scrolls the row sideways rather than hiding a button. The widths
    // where each drops are set so the row fits a 13-inch laptop with any prototype open. A window as
    // narrow as a phone gets the two rows above instead.
    <header
      inert={inert}
      className='flex shrink-0 items-center gap-2 overflow-x-auto whitespace-nowrap border-border border-b bg-card px-4 py-2 *:shrink-0 max-[1200px]:gap-1! max-[1200px]:px-2!'
    >
      {!embedded && (
        <span className='max-[1200px]:hidden! flex items-center gap-2'>
          <VintaWordmark className='h-[19px] w-auto shrink-0 text-primary' />
          <span className='max-[1560px]:hidden! font-semibold text-sm'>Prototype Lab</span>
        </span>
      )}

      {screensButton}

      <PrototypePicker prototypes={prototypes} slug={slug} onOpenPrototype={onOpenPrototype} />
      {versions.length > 0 && <VersionPicker versions={versions} selected={version} onSelect={onVersionChange} />}

      {history}

      <div className='ml-auto flex items-center gap-2'>
        {viewportSwitcher}
        {deviceMenu}
        {viewMenu}
        {inspectButton}
        {toursLink}
        {share}
        {docButton}
      </div>
    </header>
  )
}

interface PanelButtonProps {
  open: boolean
  onToggle: () => void
  /** What the button says it hides or shows, e.g. `doc panel`. */
  name: string
  OpenIcon: LucideIcon
  ClosedIcon: LucideIcon
}

/** Closes or reopens one of the panels either side of the stage. */
function PanelButton({ open, onToggle, name, OpenIcon, ClosedIcon }: PanelButtonProps) {
  const label = `${open ? 'Hide' : 'Show'} the ${name}`

  return (
    <Button variant='ghost' size='icon-sm' aria-label={label} title={label} onClick={onToggle}>
      {open ? <OpenIcon /> : <ClosedIcon />}
    </Button>
  )
}
