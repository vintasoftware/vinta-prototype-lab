import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { buildPrototypes, type PrototypeSources } from '../lib/discovery'
import { startLabTheme } from '../lib/lab-theme'
import type { StorybookOptions } from '../lib/storybook-links'
import { chosenTheme, type ViewerTheme } from '../lib/theme-param'
import type { CustomPanelTab } from './lab-api'
import { PrototypeLabApp } from './prototype-lab-app'
import type { ShareStatus } from './share'

export interface ViewerOptions {
  /** Where the component tree finds Storybook pages to link to; `false` shows no links. */
  storybook?: StorybookOptions | false
  /**
   * Shows the Mobile / Tablet / Desktop switcher; `false` draws every screen in its own viewport,
   * unless a size is chosen in the device toolbar, which shows either way.
   */
  viewportSwitcher?: boolean
  /** The tour player's address. The plugin passes it once `prototype-lab player` has built it. */
  player?: string
  /** Whether the dev server can upload shares. The plugin passes it under the dev server only. */
  share?: ShareStatus
  /** The project's own tabs for the right-hand panel. The plugin passes the ones its `tabs` module exports. */
  tabs?: readonly CustomPanelTab[]
  /**
   * The look of the viewer's own chrome when the page address has no `?theme=`: `light`, `dark`, or
   * `system` to follow the operating system. Defaults to `light`. The prototype screens are never
   * themed by it: they keep the project's own tokens, and its `dark:` styles stay off.
   */
  theme?: ViewerTheme
}

/**
 * Starts the viewer on the page. The Vite plugin calls it with the files it globbed from the
 * project's `prototypes/` folder, so adding a folder is all it takes to add a prototype.
 */
export function mountViewer(
  sources: PrototypeSources,
  options: ViewerOptions = {},
  container: HTMLElement | null = document.getElementById('root')
): void {
  if (container === null) {
    throw new Error('The page is missing the #root element the viewer mounts into.')
  }

  // Before the first render, so a dark viewer never draws light first.
  startLabTheme(container, chosenTheme(window.location.search, options.theme))

  createRoot(container).render(
    <StrictMode>
      <PrototypeLabApp
        prototypes={buildPrototypes(sources)}
        {...(options.storybook === undefined ? {} : { storybook: options.storybook })}
        {...(options.viewportSwitcher === undefined ? {} : { viewportSwitcher: options.viewportSwitcher })}
        {...(options.player === undefined ? {} : { player: options.player })}
        {...(options.share === undefined ? {} : { share: options.share })}
        {...(options.tabs === undefined ? {} : { tabs: options.tabs })}
      />
    </StrictMode>
  )
}
