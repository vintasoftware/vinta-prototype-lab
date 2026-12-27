import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react'
import { useIsMobile } from '../hooks/use-is-mobile'
import { useLabTheme } from '../hooks/use-lab-theme'
import { useVisibleBoxValue } from '../hooks/use-visible-box'
import { Button, cn, Popover, PopoverContent, PopoverTrigger } from '../ui'

/** Whether the flyout around a trigger or its content opens as a sheet. */
const SheetContext = createContext(false)

export interface FlyoutProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}

/**
 * One of the header's menus. In a wide window it is a popover under its button. On a phone it is a
 * sheet that rises from the bottom edge instead: it takes the window's width, so its rows are big
 * enough to tap, and it never opens half off the screen.
 */
export function Flyout({ children, ...props }: FlyoutProps) {
  const sheet = useIsMobile()

  return (
    <SheetContext.Provider value={sheet}>
      {sheet ? <Dialog.Root {...props}>{children}</Dialog.Root> : <Popover {...props}>{children}</Popover>}
    </SheetContext.Provider>
  )
}

/** Whether the flyout this is drawn in is a sheet, for content that lays itself out differently in one. */
export function useInSheet(): boolean {
  return useContext(SheetContext)
}

export function FlyoutTrigger(props: ComponentProps<typeof PopoverTrigger>) {
  return useContext(SheetContext) ? <Dialog.Trigger {...props} /> : <PopoverTrigger {...props} />
}

export interface FlyoutContentProps {
  /** What the menu is called: the popover's name for assistive technology, and the sheet's heading. */
  title: string
  /** The popover's classes: its width and padding. */
  className?: string
  /** The classes of the sheet's body, which pads its sides unless told otherwise. */
  sheetClassName?: string
  /** Where the popover sits against its button. A sheet takes the whole width. */
  align?: 'start' | 'center' | 'end'
  onOpenAutoFocus?: (event: Event) => void
  onCloseAutoFocus?: (event: Event) => void
  onInteractOutside?: () => void
  children: ReactNode
}

/** A field still being typed in applies as it loses focus, which a tap on a phone does not always take away. */
function blurActiveField() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
}

export function FlyoutContent({
  title,
  className,
  sheetClassName,
  align,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onInteractOutside,
  children,
}: FlyoutContentProps) {
  const sheet = useContext(SheetContext)
  const handlers = {
    ...(onOpenAutoFocus === undefined ? {} : { onOpenAutoFocus }),
    ...(onCloseAutoFocus === undefined ? {} : { onCloseAutoFocus }),
    ...(onInteractOutside === undefined ? {} : { onInteractOutside }),
  }

  if (sheet) {
    return (
      <Sheet title={title} className={sheetClassName} {...handlers}>
        {children}
      </Sheet>
    )
  }

  return (
    <PopoverContent aria-label={title} className={className} {...(align === undefined ? {} : { align })} {...handlers}>
      {children}
    </PopoverContent>
  )
}

interface SheetProps extends Pick<FlyoutContentProps, 'onOpenAutoFocus' | 'onCloseAutoFocus' | 'onInteractOutside'> {
  title: string
  className: string | undefined
  children: ReactNode
}

/**
 * The sheet: a dialog along the bottom edge, over a dimmed viewer, closed by its button, a tap
 * outside it or Escape. It sits on the bottom of what the person can see, so an on-screen keyboard
 * pushes it up rather than covering the field being typed in, and it scrolls once it is as tall as
 * the room above it.
 */
function Sheet({ title, className, children, ...handlers }: SheetProps) {
  // The viewer's own portal host, which carries its theme; the page's body when there is none.
  const { portal } = useLabTheme()
  const visible = useVisibleBoxValue()
  const covered = Math.max(0, window.innerHeight - visible.top - visible.height)

  return (
    <Dialog.Portal container={portal}>
      <Dialog.Overlay className='prototype-lab-sheet-overlay fixed inset-0 z-50 bg-black/40' />
      <Dialog.Content
        // The heading names it; there is no separate description to point at.
        aria-describedby={undefined}
        className='prototype-lab-sheet fixed inset-x-0 z-50 flex flex-col rounded-t-xl border-border border-t bg-popover text-popover-foreground shadow-lg outline-hidden'
        style={{ bottom: covered, maxHeight: Math.max(160, visible.height - 32) }}
        {...handlers}
      >
        <div className='flex shrink-0 items-center justify-between gap-2 py-2 pr-2 pl-4'>
          <Dialog.Title className='truncate font-semibold text-sm'>{title}</Dialog.Title>
          <Dialog.Close asChild>
            <Button variant='ghost' size='icon' aria-label='Close' onClick={blurActiveField}>
              <X />
            </Button>
          </Dialog.Close>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4', className)}>{children}</div>
        {/* Clear of the home indicator on a phone with no home button. */}
        <div aria-hidden='true' className='shrink-0' style={{ height: 'env(safe-area-inset-bottom)' }} />
      </Dialog.Content>
    </Dialog.Portal>
  )
}
