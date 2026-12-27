import { X } from 'lucide-react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { useLabTheme } from '../hooks/use-lab-theme'
import { type AnchorRect, overlayBox, overlayRing } from '../lib/anchor-rect'
import { ANNOTATION_KIND } from '../lib/annotation-kind'
import { commentSurfaceStyle } from '../lib/comment-surface'
import { OVERLAY_ATTRIBUTE } from '../lib/component-tree'
import { Markdown } from '../lib/markdown'
import { SHARE_PINS_ATTRIBUTE } from '../lib/share-page'
import type { Annotation } from '../types'
import { Badge, cn } from '../ui'

/** A note plus the number the viewer shows on its pin and in the notes list. */
export interface NumberedAnnotation extends Annotation {
  number: number
}

export interface AnnotationOverlayProps {
  notes: NumberedAnnotation[]
  rects: Map<string, AnchorRect>
  selectedId?: string
  onSelect: (id: string | undefined) => void
  /**
   * Draws the pins at one size on screen however far the frame is zoomed, by the
   * `--canvas-label-scale` the canvas sets. Off on the stage, which is never zoomed far.
   */
  steadyPins?: boolean
}

const CARD_WIDTH = 288
const PIN_SIZE = 24

/**
 * Draws the designers' comments on top of the screen: a ring around each commented element and a
 * numbered pin at its corner. It never touches the screen's own layout, so a prototype renders the
 * same with the overlay off.
 *
 * Its parent supplies the positioning context — the frame it measures against. The open note's card
 * is not drawn there: it floats in the viewer's own layer, above the canvas, so a frame's edge never
 * clips it and the project's styles never reach it.
 */
export function AnnotationOverlay({ notes, rects, selectedId, onSelect, steadyPins }: AnnotationOverlayProps) {
  return (
    <div
      {...{ [OVERLAY_ATTRIBUTE]: '', [SHARE_PINS_ATTRIBUTE]: '' }}
      className='pointer-events-none absolute inset-0 z-20'
    >
      {notes.map(note => {
        const rect = rects.get(note.target)
        if (rect === undefined) {
          return null
        }

        const kind = ANNOTATION_KIND[note.kind]
        const selected = note.id === selectedId

        return (
          <PopoverPrimitive.Root
            key={note.id}
            open={selected}
            onOpenChange={open => {
              if (!open) {
                onSelect(undefined)
              }
            }}
          >
            <div
              className={cn('prototype-anchor-ring', kind.ring, selected ? 'opacity-100' : 'opacity-70')}
              style={{ top: rect.top, height: rect.height, ...overlayRing(rect) }}
            />
            <PopoverPrimitive.Anchor asChild>
              <button
                type='button'
                onClick={() => onSelect(selected ? undefined : note.id)}
                aria-label={`Note ${note.number}: ${note.title}`}
                aria-expanded={selected}
                className={cn(
                  'pointer-events-auto absolute flex size-6 items-center justify-center rounded-full font-semibold text-xs shadow-sm',
                  kind.pin,
                  selected && 'ring-2 ring-foreground ring-offset-1'
                )}
                style={{
                  top: rect.top - 10,
                  left: overlayBox(rect.left - 10, PIN_SIZE).left,
                  ...(steadyPins ? { scale: 'var(--canvas-label-scale, 1)' } : {}),
                }}
              >
                {note.number}
              </button>
            </PopoverPrimitive.Anchor>
            {selected && <AnnotationCard note={note} onClose={() => onSelect(undefined)} />}
          </PopoverPrimitive.Root>
        )
      })}
    </div>
  )
}

interface AnnotationCardProps {
  note: NumberedAnnotation
  onClose: () => void
}

/**
 * The open note, floating beside its pin in the viewer's portal layer. It follows the pin as the
 * canvas pans and zooms, flips above it when there is no room below, stays inside the window, and
 * hides while its pin is out of view. Its colours are fixed and opaque: see `commentSurfaceStyle`.
 */
function AnnotationCard({ note, onClose }: AnnotationCardProps) {
  const kind = ANNOTATION_KIND[note.kind]
  const { portal, theme } = useLabTheme()

  return (
    <PopoverPrimitive.Portal container={portal}>
      <PopoverPrimitive.Content
        data-slot='annotation-card'
        side='bottom'
        align='start'
        sideOffset={10}
        collisionPadding={8}
        hideWhenDetached
        // The canvas moves the pin with a transform, which no scroll or resize reports.
        updatePositionStrategy='always'
        // Panning, zooming or working in the screen leaves the note open; its pin, its close button
        // and Escape close it.
        onInteractOutside={event => event.preventDefault()}
        onOpenAutoFocus={event => event.preventDefault()}
        aria-label={`Note ${note.number}: ${note.title}`}
        className='prototype-lab-popover z-50 max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-16px)] overflow-y-auto rounded-md border p-3 shadow-lg outline-hidden'
        style={{ width: CARD_WIDTH, ...commentSurfaceStyle(theme) }}
      >
        <div className='flex items-start justify-between gap-2'>
          <div className='flex items-center gap-2'>
            <span className={cn('size-2 rounded-full', kind.dot)} />
            <Badge variant='outline'>{kind.label}</Badge>
          </div>
          <button type='button' onClick={onClose} aria-label='Close note' className='text-muted-foreground'>
            <X className='size-4' />
          </button>
        </div>
        <p className='mt-2 font-semibold text-sm'>{note.title}</p>
        {note.body !== undefined && <Markdown source={note.body} className='text-muted-foreground' />}
        {note.author !== undefined && <p className='mt-2 text-muted-foreground text-xs'>— {note.author}</p>}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  )
}
