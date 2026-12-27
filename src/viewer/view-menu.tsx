import {
  Check,
  ChevronDown,
  Eye,
  Info,
  LayoutGrid,
  type LucideIcon,
  Maximize,
  MessageSquare,
  SquareDashedMousePointer,
} from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { useIsMobile } from '../hooks/use-is-mobile'
import type { ViewToggle, ViewToggles } from '../hooks/use-view-toggles'
import { Badge, Button, cn, Popover, PopoverContent, PopoverTrigger } from '../ui'
import { Flyout, FlyoutContent, FlyoutTrigger, useInSheet } from './flyout'

export interface ViewMenuProps {
  toggles: ViewToggles
  onToggle: (name: ViewToggle) => void
  /** Shown beside Comments. */
  noteCount: number
  /** Shows the screen alone, without the viewer; left out when there is no screen to show. */
  onPresent?: () => void
}

/**
 * The header's View menu: what the stage shows and what is drawn over the screen. It is a popover of
 * buttons rather than an ARIA menu, because a menu item cannot hold the info button Hotspots needs.
 *
 * Canvas and Full-screen replace the stage, so they close it. Comments and Hotspots are drawn over
 * the screen, so it stays open to turn on both, or to turn one off again.
 *
 * On a phone the button is the eye alone, and the menu is a sheet: its rows are taller, the keys
 * are left out, and what hotspots are is written under the switch, where the popover has a button.
 */
export function ViewMenu({ toggles, onToggle, noteCount, onPresent }: ViewMenuProps) {
  const [open, setOpen] = useState(false)
  // The canvas takes the focus as it opens, for its keys; the menu closing must not take it back.
  const openingCanvas = useRef(false)
  const anyOn = toggles.canvas || toggles.notes || toggles.hotspots
  const mobile = useIsMobile()

  return (
    <Flyout open={open} onOpenChange={setOpen}>
      <FlyoutTrigger asChild>
        {/* Tinted while something in the menu is on, so that shows with the menu closed. */}
        <Button
          variant={anyOn ? 'light' : 'ghost'}
          size={mobile ? 'icon-sm' : 'sm'}
          aria-label='View'
          title='What the viewer shows'
        >
          <Eye />
          {!mobile && (
            <>
              View
              <ChevronDown />
            </>
          )}
        </Button>
      </FlyoutTrigger>
      <FlyoutContent
        title='View'
        align='end'
        className='w-60 p-1'
        sheetClassName='px-2'
        onCloseAutoFocus={event => {
          if (openingCanvas.current) {
            event.preventDefault()
          }
          openingCanvas.current = false
        }}
      >
        <ViewItem
          label='Canvas'
          Icon={LayoutGrid}
          shortcut='v'
          pressed={toggles.canvas}
          onClick={() => {
            openingCanvas.current = !toggles.canvas
            setOpen(false)
            onToggle('canvas')
          }}
        />
        <ViewItem
          label='Comments'
          Icon={MessageSquare}
          shortcut='c'
          pressed={toggles.notes}
          onClick={() => onToggle('notes')}
        >
          {noteCount > 0 && <Badge variant='neutral'>{noteCount}</Badge>}
        </ViewItem>
        <div className='flex items-center'>
          <ViewItem
            label='Hotspots'
            Icon={SquareDashedMousePointer}
            shortcut='h'
            pressed={toggles.hotspots}
            onClick={() => onToggle('hotspots')}
          />
          {!mobile && <HotspotsInfo />}
        </div>
        {mobile && (
          <div className='space-y-1 pr-2 pb-2 pl-9 text-muted-foreground text-xs'>
            <HotspotsHelp />
          </div>
        )}
        {onPresent !== undefined && (
          <ViewItem
            label='Full-screen'
            Icon={Maximize}
            shortcut='p'
            onClick={() => {
              setOpen(false)
              onPresent()
            }}
          />
        )}
      </FlyoutContent>
    </Flyout>
  )
}

interface ViewItemProps {
  label: string
  Icon: LucideIcon
  /** The key that does the same with the menu closed. */
  shortcut: string
  /** Whether it is on. Left out for an item that is not a switch. */
  pressed?: boolean
  onClick: () => void
  children?: ReactNode
}

function ViewItem({ label, Icon, shortcut, pressed, onClick, children }: ViewItemProps) {
  // A sheet is on a phone: the row is tall enough for a finger, and there is no key to name.
  const inSheet = useInSheet()

  return (
    <Button
      variant='ghost'
      size='sm'
      aria-label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut}
      className={cn(
        'w-full min-w-0 flex-1 justify-start px-2 font-normal',
        inSheet && "h-11 gap-3 text-sm [&_svg:not([class*='size-'])]:size-4"
      )}
      onClick={onClick}
    >
      <Icon className={pressed ? 'text-primary' : 'text-muted-foreground'} />
      {label}
      {children}
      <span className='ml-auto flex items-center gap-2'>
        {pressed && <Check className='text-primary' />}
        {!inSheet && (
          <kbd className='rounded border border-border px-1.5 font-mono text-muted-foreground text-xs uppercase'>
            {shortcut}
          </kbd>
        )}
      </span>
    </Button>
  )
}

/** Says what hotspots are, since on a screen that has none the switch changes nothing on show. */
function HotspotsInfo() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label='What are hotspots?'
          title='What are hotspots?'
          className='text-muted-foreground'
        >
          <Info />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' aria-label='What are hotspots?' className='space-y-2 text-sm'>
        <p className='font-semibold'>Hotspots</p>
        <HotspotsHelp />
      </PopoverContent>
    </Popover>
  )
}

/** What hotspots are, and what the switch does: in the info popover, or under the switch in a sheet. */
function HotspotsHelp() {
  return (
    <>
      <p>
        Invisible click areas laid over parts of a screen that are not real controls, such as an image or a chart.
        Clicking one opens another screen.
      </p>
      <p className='text-muted-foreground'>
        Turn this on to highlight them. They work either way. Ordinary buttons and links are not highlighted, so a
        screen without hotspots looks the same.
      </p>
    </>
  )
}
