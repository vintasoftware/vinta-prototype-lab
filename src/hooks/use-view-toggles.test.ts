import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useViewToggles } from './use-view-toggles'

describe('useViewToggles', () => {
  it('opens with the screens panel out, and flips or sets each one', () => {
    const { result } = renderHook(() => useViewToggles())
    expect(result.current.toggles).toMatchObject({ screens: true, doc: false, notes: false })

    act(() => result.current.toggle('doc'))
    act(() => result.current.setToggle('notes', true))

    expect(result.current.toggles).toMatchObject({ screens: true, doc: true, notes: true })
  })

  it('opens as it is told to', () => {
    const { result } = renderHook(() => useViewToggles({ screens: false, doc: true }))

    expect(result.current.toggles).toMatchObject({ screens: false, doc: true })
  })

  describe('with one panel at a time, as on a phone', () => {
    it('starts with both panels shut, whatever it was told to open with', () => {
      const { result } = renderHook(() => useViewToggles({ screens: true, doc: true }, true))

      expect(result.current.toggles).toMatchObject({ screens: false, doc: false })
    })

    it('shuts one panel as the other opens', () => {
      const { result } = renderHook(() => useViewToggles({}, true))

      act(() => result.current.toggle('screens'))
      expect(result.current.toggles).toMatchObject({ screens: true, doc: false })

      act(() => result.current.setToggle('doc', true))
      expect(result.current.toggles).toMatchObject({ screens: false, doc: true })

      act(() => result.current.toggle('doc'))
      expect(result.current.toggles).toMatchObject({ screens: false, doc: false })
    })

    it('leaves the other panel alone when one that is already shut is shut', () => {
      const { result } = renderHook(() => useViewToggles({}, true))

      act(() => result.current.setToggle('doc', true))
      act(() => result.current.setToggle('screens', false))

      expect(result.current.toggles).toMatchObject({ screens: false, doc: true })
    })

    it('keeps the wide window’s panels as they were, to remember and to come back to', () => {
      const { result, rerender } = renderHook(({ onePanel }) => useViewToggles({ doc: true }, onePanel), {
        initialProps: { onePanel: true },
      })

      act(() => result.current.toggle('screens'))
      act(() => result.current.toggle('screens'))
      expect(result.current.widePanels).toEqual({ screens: true, doc: true })

      rerender({ onePanel: false })
      expect(result.current.toggles).toMatchObject({ screens: true, doc: true })
    })

    it('still flips everything that is not a panel', () => {
      const { result } = renderHook(() => useViewToggles({}, true))

      act(() => result.current.toggle('notes'))

      expect(result.current.toggles.notes).toBe(true)
    })
  })
})
