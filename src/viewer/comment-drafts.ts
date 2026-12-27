import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { z } from 'zod'
import { ANNOTATION_KINDS } from '../lib/annotation-kind'
import { DEV_RELOAD_EVENT } from '../lib/constants'
import type { AnnotationKind } from '../types'
import type { CommentDraft } from './comment-composer'

/** Where unsaved comments are kept: for this browser tab only, until it is closed. */
export const DRAFTS_KEY = 'prototype-lab.comment-drafts'

/** How long after the dev server says it will reload the page a page leaving is taken for that reload. */
const DEV_RELOAD_MS = 1000

/** What a comment is being written on. */
export interface DraftPlace {
  slug: string
  screenId: string
  /** The state open while it was written, to go back to: the component may be in no other. */
  variant: string
  target: string
  /** The comment being changed. Absent for a new one. */
  noteId?: string | undefined
}

/** A comment typed and not saved yet. */
export interface UnsavedComment extends DraftPlace {
  draft: CommentDraft
}

const unsavedSchema = z.object({
  slug: z.string(),
  screenId: z.string(),
  variant: z.string(),
  target: z.string(),
  noteId: z.string().optional(),
  draft: z.object({
    kind: z.enum(ANNOTATION_KINDS as [AnnotationKind, ...AnnotationKind[]]),
    title: z.string(),
    body: z.string(),
    author: z.string(),
    name: z.string().optional(),
  }),
})

/** One draft per existing comment, and one per component of a screen for new ones, in any state. */
export function draftKey({ slug, screenId, target, noteId }: Omit<DraftPlace, 'variant'>): string {
  return JSON.stringify(noteId === undefined ? [slug, 'new', screenId, target] : [slug, 'edit', noteId])
}

/** The drafts as they were left. Anything unreadable is dropped on its own, keeping the rest. */
export function readDrafts(): Map<string, UnsavedComment> {
  const drafts = new Map<string, UnsavedComment>()
  try {
    const stored: unknown = JSON.parse(window.sessionStorage.getItem(DRAFTS_KEY) ?? '[]')
    for (const item of Array.isArray(stored) ? stored : []) {
      const { success, data } = unsavedSchema.safeParse(item)
      if (success) {
        const { name, ...draft } = data.draft
        drafts.set(draftKey(data), { ...data, draft: { ...draft, ...(name === undefined ? {} : { name }) } })
      }
    }
  } catch {
    // Storage that is refused or unreadable counts as nothing saved.
  }
  return drafts
}

function writeDrafts(drafts: ReadonlyMap<string, UnsavedComment>): void {
  try {
    window.sessionStorage.setItem(DRAFTS_KEY, JSON.stringify([...drafts.values()]))
  } catch {
    // A browser that refuses storage still keeps the drafts while the page is open.
  }
}

export interface CommentDrafts {
  all: () => UnsavedComment[]
  get: (key: string) => UnsavedComment | undefined
  set: (comment: UnsavedComment) => void
  remove: (key: string) => void
}

/**
 * Comments typed and not saved. They are held apart from the form, which goes away with its tab,
 * its panel or its screen, and in the browser's session storage, so a reload keeps them. The
 * browser asks before the page is left while there are any.
 */
export function useCommentDrafts(): CommentDrafts {
  const [held] = useState(readDrafts)
  // Rendered again only when a draft appears or goes, so typing does not render the whole viewer.
  const [, render] = useReducer((count: number) => count + 1, 0)

  const drafts = useMemo(
    (): CommentDrafts => ({
      all: () => [...held.values()],
      get: key => held.get(key),
      set: comment => {
        const key = draftKey(comment)
        const added = !held.has(key)
        held.set(key, comment)
        writeDrafts(held)
        if (added) {
          render()
        }
      },
      remove: key => {
        if (held.delete(key)) {
          writeDrafts(held)
          render()
        }
      },
    }),
    [held]
  )

  useLeaveWarning(held.size > 0)
  return drafts
}

/** Has the browser ask before the page is left, except when the dev server is what reloads it. */
function useLeaveWarning(active: boolean): void {
  const warn = useCallback((event: BeforeUnloadEvent) => event.preventDefault(), [])

  useEffect(() => {
    if (!active) {
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const onDevReload = () => {
      window.removeEventListener('beforeunload', warn)
      clearTimeout(timer)
      // Vite can announce a reload it then does not make, so the warning comes back.
      timer = setTimeout(() => window.addEventListener('beforeunload', warn), DEV_RELOAD_MS)
    }
    window.addEventListener('beforeunload', warn)
    window.addEventListener(DEV_RELOAD_EVENT, onDevReload)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener(DEV_RELOAD_EVENT, onDevReload)
    }
  }, [active, warn])
}
