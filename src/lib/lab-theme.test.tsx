import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PrototypeFrame } from '../components/prototype-frame'
import { ScreenThumbnail } from '../components/screen-thumbnail'
import type { PrototypeScreen } from '../types'
import { Popover, PopoverContent, PopoverTrigger } from '../ui'
import { PresentingStage } from '../viewer/presenting-stage'
import {
  LAB_PORTAL_ATTRIBUTE,
  LAB_SCREEN_ATTRIBUTE,
  LAB_THEME_ATTRIBUTE,
  labTheme,
  readScreenStyle,
  startLabTheme,
} from './lab-theme'
import { DARK_TOKEN_NAMES } from './theme-tokens'

/** The project's own values, as its stylesheet leaves them on the page, outside the viewer's root. */
const PROJECT = { '--primary': '#0a7d33', '--background': '#fffdf5', '--border': '#d9d2c0' } as const

/** A `prefers-color-scheme` the test can flip, as the operating system does. */
function stubSystem(dark: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    matches: dark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  vi.spyOn(window, 'matchMedia').mockImplementation(() => query as unknown as MediaQueryList)
  return {
    set(next: boolean) {
      query.matches = next
      for (const listener of listeners) {
        listener()
      }
    },
    listeners,
  }
}

describe('the viewer theme', () => {
  let container: HTMLElement
  let stop: (() => void) | undefined

  beforeEach(() => {
    for (const [name, value] of Object.entries(PROJECT)) {
      document.body.style.setProperty(name, value)
    }
    container = document.createElement('div')
    document.body.append(container)
  })

  afterEach(() => {
    stop?.()
    stop = undefined
    container.remove()
    document.body.removeAttribute('style')
    document.documentElement.className = ''
  })

  function start(theme: Parameters<typeof startLabTheme>[1]) {
    stop = startLabTheme(container, theme)
  }

  describe('startLabTheme', () => {
    it('marks the viewer root dark, and nothing above it', () => {
      start('dark')

      expect(container).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
      expect(document.body).not.toHaveAttribute(LAB_THEME_ATTRIBUTE)
      expect(document.documentElement).not.toHaveAttribute(LAB_THEME_ATTRIBUTE)
      // The project's own `dark:` styles hang on this class, which the viewer never sets.
      expect(document.documentElement).not.toHaveClass('dark')
      expect(container).not.toHaveClass('dark')
    })

    it('marks the root light for the light theme, and gives the screens back only the text colour', () => {
      document.body.style.color = 'rgb(20, 63, 115)'
      start('light')

      expect(container).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
      expect(labTheme().screenStyle).toEqual({ color: 'rgb(20, 63, 115)' })
    })

    it('gives the popovers a host of their own, beside the root, in the same theme', () => {
      start('dark')

      const host = document.querySelector(`body > [${LAB_PORTAL_ATTRIBUTE}]`)
      expect(host).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
      expect(labTheme().portal).toBe(host)
      expect(container.contains(host)).toBe(false)
    })

    it('follows the operating system for `system`, as it changes', () => {
      const system = stubSystem(false)
      start('system')
      const host = labTheme().portal

      expect(container).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')

      act(() => system.set(true))
      expect(container).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
      expect(host).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
      expect(labTheme().screenStyle).toHaveProperty('--primary')

      act(() => system.set(false))
      expect(container).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
      expect(labTheme().screenStyle).not.toHaveProperty('--primary')
    })

    it('follows the page text colour when a screen changes the page, as a dark mode switch does', async () => {
      document.body.style.color = 'rgb(0, 0, 0)'
      start('light')

      document.body.style.color = 'rgb(255, 255, 255)'

      await vi.waitFor(() => expect(labTheme().screenStyle).toEqual({ color: 'rgb(255, 255, 255)' }))
    })

    it('does not listen to the operating system for a theme named outright', () => {
      const system = stubSystem(true)
      start('light')

      expect(container).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
      expect(system.listeners.size).toBe(0)
    })

    it('takes everything off again when stopped', () => {
      const system = stubSystem(true)
      start('system')
      stop?.()
      stop = undefined

      expect(container).not.toHaveAttribute(LAB_THEME_ATTRIBUTE)
      expect(document.querySelector(`[${LAB_PORTAL_ATTRIBUTE}]`)).toBeNull()
      expect(system.listeners.size).toBe(0)
      expect(labTheme()).toEqual({ theme: 'light', screenStyle: undefined, portal: undefined })
    })
  })

  describe('readScreenStyle', () => {
    it("copies every dark token from outside the viewer's root, overrides included", () => {
      const style = readScreenStyle(container, 'dark') as Record<string, string>

      expect(Object.keys(style)).toEqual(expect.arrayContaining([...DARK_TOKEN_NAMES]))
      for (const [name, value] of Object.entries(PROJECT)) {
        expect(style[name]).toBe(value)
      }
    })

    it('clears a token the page does not define, so the chrome value does not show through', () => {
      expect((readScreenStyle(container, 'dark') as Record<string, string>)['--sidebar-ring']).toBe('initial')
    })

    it("copies the chrome's own copy of a token too, for what the package draws in a screen", () => {
      document.body.style.setProperty('--lab-primary', 'rgb(10, 125, 51)')

      expect(readScreenStyle(container, 'dark')).toHaveProperty('--lab-primary', 'rgb(10, 125, 51)')
    })

    it('reads the values the project has, not the ones the dark root gives itself', () => {
      // What `[data-lab-theme="dark"]` does in the stylesheet.
      container.style.setProperty('--primary', '#000000')
      start('dark')

      expect((labTheme().screenStyle as Record<string, string>)['--primary']).toBe(PROJECT['--primary'])
    })
  })

  describe('a screen under the dark chrome', () => {
    const Screen = () => <h1 className='dark:text-white'>Visit note</h1>
    const prototypeScreen = {
      id: 'note',
      variant: 'default',
      viewport: 'mobile',
      Component: Screen,
    } as unknown as PrototypeScreen

    /** The element the screen is drawn in: the nearest one carrying the screen mark. */
    function screenRoot(): HTMLElement {
      const root = screen.getByText('Visit note').closest<HTMLElement>(`[${LAB_SCREEN_ATTRIBUTE}]`)
      if (root === null) {
        throw new Error('The screen is not inside a screen root.')
      }
      return root
    }

    function expectProjectTokens(root: HTMLElement) {
      for (const [name, value] of Object.entries(PROJECT)) {
        expect(root.style.getPropertyValue(name)).toBe(value)
      }
      // The chrome's root is an ancestor, so the mark alone is what stops its `dark:` styles.
      expect(root.closest(`[${LAB_THEME_ATTRIBUTE}="dark"]`)).toBe(container)
      expect(root.closest('.dark')).toBeNull()
    }

    it('keeps the project tokens on the stage frame, with the frame keeping its own size', () => {
      start('dark')
      render(
        <PrototypeFrame viewport='mobile' frameRef={{ current: null }} size={{ width: 390, height: 844 }}>
          <Screen />
        </PrototypeFrame>,
        { container }
      )

      expectProjectTokens(screenRoot())
      expect(screenRoot().style.width).toBe('390px')
      expect(screenRoot().style.height).toBe('844px')
    })

    it('keeps the project tokens on a canvas frame', () => {
      start('dark')
      render(<ScreenThumbnail screen={prototypeScreen} showHotspots={false} />, { container })

      expectProjectTokens(screenRoot())
    })

    it('keeps the project tokens while presenting, framed or filling the window', () => {
      start('dark')
      const stage = (size?: { width: number; height: number }) => (
        <PresentingStage box={{ top: 0, height: 700 }} size={size} onExit={() => {}}>
          <Screen />
        </PresentingStage>
      )
      const view = render(stage({ width: 390, height: 844 }), { container })

      expectProjectTokens(screenRoot())
      expect(screenRoot().style.width).toBe('390px')
      // The stage around the frame, and the way out, are the viewer's and stay dark.
      expect(screen.getByRole('button', { name: 'Stop presenting' }).closest(`[${LAB_SCREEN_ATTRIBUTE}]`)).toBeNull()

      view.rerender(stage())
      expectProjectTokens(screenRoot())
    })

    it('marks the screen and sets no tokens while the chrome is light', () => {
      start('light')
      render(
        <PrototypeFrame viewport='mobile' frameRef={{ current: null }}>
          <Screen />
        </PrototypeFrame>,
        { container }
      )

      expect(screenRoot().style.getPropertyValue('--primary')).toBe('')
      expect(screenRoot().style.getPropertyValue('color')).toBe('')
    })

    it('takes the tokens up and drops them as the system theme changes', () => {
      const system = stubSystem(false)
      start('system')
      render(
        <PrototypeFrame viewport='mobile' frameRef={{ current: null }}>
          <Screen />
        </PrototypeFrame>,
        { container }
      )
      expect(screenRoot().style.getPropertyValue('--primary')).toBe('')

      act(() => system.set(true))
      expect(screenRoot().style.getPropertyValue('--primary')).toBe(PROJECT['--primary'])

      act(() => system.set(false))
      expect(screenRoot().style.getPropertyValue('--primary')).toBe('')
    })

    it('draws a screen with no viewer theme around it as it always did', () => {
      render(
        <PrototypeFrame viewport='mobile' frameRef={{ current: null }}>
          <Screen />
        </PrototypeFrame>
      )

      expect(screenRoot().style.getPropertyValue('--primary')).toBe('')
    })
  })

  describe("the viewer's popovers", () => {
    const popover = (
      <Popover>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>Share a static copy</PopoverContent>
      </Popover>
    )

    it('open in the themed host, so a portal out of the root is dark too', async () => {
      start('dark')
      render(popover, { container })

      await userEvent.click(screen.getByRole('button', { name: 'Open' }))

      const content = screen.getByText('Share a static copy')
      expect(content.closest(`[${LAB_THEME_ATTRIBUTE}="dark"]`)).toBe(labTheme().portal)
      expect(content.closest(`[${LAB_SCREEN_ATTRIBUTE}]`)).toBeNull()
    })

    it('open on the page body when there is no viewer theme', async () => {
      render(popover)

      await userEvent.click(screen.getByRole('button', { name: 'Open' }))

      expect(screen.getByText('Share a static copy').closest(`[${LAB_PORTAL_ATTRIBUTE}]`)).toBeNull()
    })
  })
})
