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
import type { ViewToggle, ViewToggles } from '../hooks/use-view-toggles'
import { Badge, Button, Popover, PopoverContent, PopoverTrigger } from '../ui'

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
 */
export function ViewMenu({ toggles, onToggle, noteCount, onPresent }: ViewMenuProps) {
  const [open, setOpen] = useState(false)
  // The canvas takes the focus as it opens, for its keys; the menu closing must not take it back.
  const openingCanvas = useRef(false)
  const anyOn = toggles.canvas || toggles.notes || toggles.hotspots

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* Tinted while something in the menu is on, so that shows with the menu closed. */}
        <Button variant={anyOn ? 'light' : 'ghost'} size='sm' title='What the viewer shows'>
          <Eye />
          View
          <ChevronDown />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='end'
        aria-label='View'
        className='w-60 p-1'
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
          <HotspotsInfo />
        </div>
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
      </PopoverContent>
    </Popover>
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
  return (
    <Button
      variant='ghost'
      size='sm'
      aria-label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut}
      className='w-full min-w-0 flex-1 justify-start px-2 font-normal'
      onClick={onClick}
    >
      <Icon className={pressed ? 'text-primary' : 'text-muted-foreground'} />
      {label}
      {children}
      <span className='ml-auto flex items-center gap-2'>
        {pressed && <Check className='text-primary' />}
        <kbd className='rounded border border-border px-1.5 font-mono text-muted-foreground text-xs uppercase'>
          {shortcut}
        </kbd>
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
        <p>
          Invisible click areas laid over parts of a screen that are not real controls, such as an image or a chart.
          Clicking one opens another screen.
        </p>
        <p className='text-muted-foreground'>
          Turn this on to highlight them. They work either way. Ordinary buttons and links are not highlighted, so a
          screen without hotspots looks the same.
        </p>
      </PopoverContent>
    </Popover>
  )
}
