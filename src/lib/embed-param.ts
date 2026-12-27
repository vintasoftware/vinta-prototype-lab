/**
 * `?embed` in the page address hides the logo of the viewer and the tour player, for an app that shows
 * them as its own.
 */
export const EMBED_PARAM = 'embed'

/** Whether a page's query string asks for embed mode. As with `?present`, being there is enough. */
export function embeddedIn(search: string): boolean {
  return new URLSearchParams(search).has(EMBED_PARAM)
}
