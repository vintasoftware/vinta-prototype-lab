import { MessageSquarePlus } from 'lucide-react'
import { type AnchorRect, overlayBox, overlayRing } from '../lib/anchor-rect'
import { OVERLAY_ATTRIBUTE } from '../lib/component-tree'
import { SHARE_OMIT_ATTRIBUTE } from '../lib/static-snapshot'
import { CopyLinkButton } from './copy-link-button'

export interface InspectOverlayProps {
  selected?: AnchorRect
  hovered?: AnchorRect
  /** Name of the picked component, shown on the label under its box. */
  label?: string
  /** Opens the comment form on the picked component. Left out where comments cannot be written. */
  onComment?: () => void
}

const LABEL_WIDTH = 240

/** Outlines the picked component on the screen, and whatever the pointer is over while inspecting. */
export function InspectOverlay({ selected, hovered, label, onComment }: InspectOverlayProps) {
  return (
    <div {...{ [OVERLAY_ATTRIBUTE]: '' }} className='pointer-events-none absolute inset-0 z-10'>
      {hovered !== undefined && (
        <div
          {...{ [SHARE_OMIT_ATTRIBUTE]: '' }}
          className='absolute bg-cyan-400/15 ring-1 ring-cyan-500'
          style={{ top: hovered.top, height: hovered.height, ...overlayRing(hovered) }}
        />
      )}

      {selected !== undefined && (
        <>
          <div
            className='absolute rounded-sm ring-2 ring-indigo-500'
            style={{ top: selected.top, height: selected.height, ...overlayRing(selected) }}
          />
          {label !== undefined && (
            <span
              className='pointer-events-auto absolute flex items-center gap-1 rounded-sm bg-indigo-600 py-0.5 pr-0.5 pl-1.5 font-mono text-white text-xs'
              style={{
                top: selected.top + selected.height + 4,
                left: overlayBox(selected.left, LABEL_WIDTH).left,
                maxWidth: `min(${LABEL_WIDTH}px, 100%)`,
              }}
            >
              <span className='truncate'>{label}</span>
              {onComment !== undefined && (
                <button
                  type='button'
                  {...{ [SHARE_OMIT_ATTRIBUTE]: '' }}
                  aria-label={`Comment on ${label}`}
                  title={`Comment on ${label}`}
                  onClick={onComment}
                  className='flex size-5 shrink-0 items-center justify-center rounded hover:bg-white/20'
                >
                  <MessageSquarePlus className='size-3' />
                </button>
              )}
              <CopyLinkButton picked={label} className='hover:bg-white/20' />
            </span>
          )}
        </>
      )}
    </div>
  )
}
