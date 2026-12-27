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
import type { ViewToggle, ViewToggles } from '../hooks/use-view-toggles'
import { VIEWPORT_LABEL } from '../lib/constants'
import type { Prototype, PrototypeVersion, ScreenViewport } from '../types'
import { Button, SegmentedToggle } from '../ui'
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
}: ViewerHeaderProps) {
  return (
    // One row always: a narrower window drops the labels first, then the title and the size fields,
    // and a window narrower still scrolls the row sideways rather than hiding a button. The widths
    // where each drops are set so the row fits a 13-inch laptop with any prototype open.
    <header className='flex shrink-0 items-center gap-2 overflow-x-auto whitespace-nowrap border-border border-b bg-card px-4 py-2 *:shrink-0 max-[1200px]:gap-1! max-[1200px]:px-2!'>
      {!embedded && (
        <span className='max-[1200px]:hidden! flex items-center gap-2'>
          <VintaWordmark className='h-[19px] w-auto shrink-0 text-primary' />
          <span className='max-[1560px]:hidden! font-semibold text-sm'>Prototype Lab</span>
        </span>
      )}

      <PanelButton
        open={toggles.screens}
        onToggle={() => onToggle('screens')}
        name='screens panel'
        OpenIcon={PanelLeftClose}
        ClosedIcon={PanelLeft}
      />

      <PrototypePicker prototypes={prototypes} slug={slug} onOpenPrototype={onOpenPrototype} />
      {versions.length > 0 && <VersionPicker versions={versions} selected={version} onSelect={onVersionChange} />}

      <div className='flex items-center gap-1'>
        <Button variant='outline' size='icon-sm' aria-label='Back' title='Back' onClick={onBack} disabled={!canGoBack}>
          <ArrowLeft />
        </Button>
        <Button variant='ghost' size='icon-sm' aria-label='Restart' title='Restart' onClick={onRestart}>
          <RotateCcw />
        </Button>
      </div>

      <div className='ml-auto flex items-center gap-2'>
        {viewport !== undefined && onViewportChange !== undefined && (
          <SegmentedToggle size='sm' options={VIEWPORT_OPTIONS} value={viewport} onValueChange={onViewportChange} />
        )}

        <DeviceMenu {...device} />

        <ViewMenu
          toggles={toggles}
          onToggle={onToggle}
          noteCount={noteCount}
          {...(onPresent === undefined ? {} : { onPresent })}
        />

        <Button
          variant={toggles.inspect ? 'light' : 'ghost'}
          size='sm'
          aria-label='Inspect'
          title='Inspect'
          onClick={() => onToggle('inspect')}
        >
          <Crosshair />
          <Label>Inspect</Label>
        </Button>

        {playerHref !== undefined && (
          <Button variant='ghost' size='sm' asChild>
            <a
              href={playerHref}
              target='_blank'
              rel='noopener'
              aria-label='Tours'
              title='Tours: open the guided tour player in a new tab'
            >
              <MonitorPlay />
              <Label>Tours</Label>
            </a>
          </Button>
        )}

        {share}

        <PanelButton
          open={toggles.doc}
          onToggle={() => onToggle('doc')}
          name='doc panel'
          OpenIcon={PanelRightClose}
          ClosedIcon={PanelRight}
        />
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
