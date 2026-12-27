import { EMBED_PARAM, embeddedIn } from './embed-param'
import { THEME_PARAM, themeIn } from './theme-param'

/**
 * The tour player's address with what the viewer's own address asks of the look: `?embed` and
 * `?theme=`. The rest of the query is about the viewer, so it stays behind.
 */
export function playerHrefFrom(player: string, search: string): string {
  const theme = themeIn(search)
  const query = [
    ...(embeddedIn(search) ? [EMBED_PARAM] : []),
    ...(theme === undefined ? [] : [`${THEME_PARAM}=${theme}`]),
  ].join('&')
  return query === '' ? player : `${player}?${query}`
}
