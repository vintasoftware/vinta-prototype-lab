import { describe, expect, it, vi } from 'vitest'
import { PANELS_KEY, readPanelMemory, writePanelMemory } from './panel-memory'

describe('panel memory', () => {
  it('reads back what was written', () => {
    writePanelMemory({ screens: false, doc: true, tab: 'notes' })

    expect(readPanelMemory()).toEqual({ screens: false, doc: true, tab: 'notes' })
  })

  it('is empty on a first visit', () => {
    expect(readPanelMemory()).toEqual({})
  })

  it('treats unreadable storage as nothing saved', () => {
    localStorage.setItem(PANELS_KEY, '{not json')
    expect(readPanelMemory()).toEqual({})

    localStorage.setItem(PANELS_KEY, '"a string"')
    expect(readPanelMemory()).toEqual({})
  })

  it('keeps the fields that are valid and drops the rest', () => {
    localStorage.setItem(PANELS_KEY, JSON.stringify({ screens: 'yes', doc: false, tab: '' }))

    expect(readPanelMemory()).toEqual({ doc: false })
  })

  it('survives a browser that refuses storage', () => {
    const refuse = () => {
      throw new Error('storage disabled')
    }
    vi.spyOn(window, 'localStorage', 'get').mockReturnValue({ getItem: refuse, setItem: refuse } as unknown as Storage)

    expect(() => writePanelMemory({ screens: true, doc: true, tab: 'doc' })).not.toThrow()
    expect(readPanelMemory()).toEqual({})
  })
})
