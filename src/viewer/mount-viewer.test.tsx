import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LAB_THEME_ATTRIBUTE } from '../lib/lab-theme'

const render = vi.fn()
const createRoot = vi.fn(() => ({ render, unmount: vi.fn() }))

vi.mock('react-dom/client', () => ({ createRoot }))

// The viewer itself is tested on its own; this file tests the mount call only.
vi.mock('./prototype-lab-app', () => ({ PrototypeLabApp: () => null }))

const { mountViewer } = await import('./mount-viewer')

const NO_FILES = { docs: {}, annotations: {}, screens: {} }

describe('mountViewer', () => {
  beforeEach(() => {
    createRoot.mockClear()
    render.mockClear()
    document.body.innerHTML = ''
  })

  it('mounts the viewer into the root element', () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)

    mountViewer(NO_FILES)

    expect(createRoot).toHaveBeenCalledWith(root)
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('says which element is missing rather than mounting nothing', () => {
    expect(() => mountViewer(NO_FILES)).toThrow(/#root/)
  })

  describe('the theme', () => {
    afterEach(() => window.history.replaceState(null, '', '/'))

    function mountAt(address: string, options?: Parameters<typeof mountViewer>[1]): HTMLElement {
      window.history.replaceState(null, '', address)
      const root = document.createElement('div')
      root.id = 'root'
      document.body.append(root)
      mountViewer(NO_FILES, options)
      return root
    }

    it('is light with no parameter and no option, as before', () => {
      expect(mountAt('/')).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
    })

    it('takes ?theme= from the address', () => {
      expect(mountAt('/?theme=dark#/p/booking/home')).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
    })

    it('takes the option as the default when the address names no theme', () => {
      expect(mountAt('/#/p/booking/home', { theme: 'dark' })).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
    })

    it('lets the address win over the option', () => {
      expect(mountAt('/?theme=light', { theme: 'dark' })).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
    })

    it('falls back to the option, then to light, for a value it does not know', () => {
      expect(mountAt('/?theme=sepia', { theme: 'dark' })).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
      document.body.innerHTML = ''
      expect(mountAt('/?theme=sepia')).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
    })

    it('follows the operating system for `system`', () => {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        query =>
          ({
            matches: query === '(prefers-color-scheme: dark)',
            addEventListener: () => {},
            removeEventListener: () => {},
          }) as unknown as MediaQueryList
      )

      expect(mountAt('/?theme=system')).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
    })

    it('is on the root before the first render, so a dark viewer never draws light', () => {
      let themeAtRender: string | null = null
      render.mockImplementationOnce(() => {
        themeAtRender = document.getElementById('root')?.getAttribute(LAB_THEME_ATTRIBUTE) ?? null
      })

      mountAt('/?theme=dark')

      expect(themeAtRender).toBe('dark')
    })

    it('never puts a `dark` class on the page, which would turn on the project styles', () => {
      const root = mountAt('/?theme=dark')

      expect(document.documentElement).not.toHaveClass('dark')
      expect(document.body).not.toHaveClass('dark')
      expect(root).not.toHaveClass('dark')
    })
  })
})
