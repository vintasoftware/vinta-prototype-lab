import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LAB_THEME_ATTRIBUTE } from '../lib/lab-theme'

const render = vi.fn()
const createRoot = vi.fn(() => ({ render, unmount: vi.fn() }))

vi.mock('react-dom/client', () => ({ createRoot }))

// The player itself is tested on its own; this file tests the mount call only.
vi.mock('./player-app', () => ({ PlayerApp: () => null }))

const { mountPlayer } = await import('./mount-player')

const NO_FILES = { docs: {}, annotations: {}, screens: {}, tours: {} }

describe('mountPlayer', () => {
  beforeEach(() => {
    createRoot.mockClear()
    render.mockClear()
    document.body.innerHTML = ''
  })

  afterEach(() => window.history.replaceState(null, '', '/'))

  function mountAt(address: string, options?: Parameters<typeof mountPlayer>[1]): HTMLElement {
    window.history.replaceState(null, '', address)
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    mountPlayer(NO_FILES, options)
    return root
  }

  it('mounts the player into the root element, light by default', () => {
    const root = mountAt('/')

    expect(createRoot).toHaveBeenCalledWith(root)
    expect(render).toHaveBeenCalledTimes(1)
    expect(root).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
  })

  it('takes the same ?theme= as the viewer, over its own option', () => {
    expect(mountAt('/?theme=dark#/tour/booking/1')).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
    document.body.innerHTML = ''
    expect(mountAt('/', { theme: 'dark' })).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'dark')
    document.body.innerHTML = ''
    expect(mountAt('/?theme=light', { theme: 'dark' })).toHaveAttribute(LAB_THEME_ATTRIBUTE, 'light')
  })

  it('says which element is missing rather than mounting nothing', () => {
    expect(() => mountPlayer(NO_FILES)).toThrow(/#root/)
  })
})
