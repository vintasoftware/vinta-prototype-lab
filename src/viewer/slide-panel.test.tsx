import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePhoneWindow } from '../../test/phone-window'
import { SLIDE_DURATION_MS, SlidePanel } from './slide-panel'

function Panel({ open }: { open: boolean }) {
  return (
    <SlidePanel open={open} side='right' widthClass='w-96' title='Docs' onClose={() => {}}>
      <aside aria-label='Doc'>Doc</aside>
    </SlidePanel>
  )
}

describe('SlidePanel', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps a closing panel drawn until it has slid away, hidden from assistive technology meanwhile', () => {
    const { rerender } = render(<Panel open />)
    expect(screen.getByRole('complementary', { name: 'Doc' })).toBeInTheDocument()

    rerender(<Panel open={false} />)
    expect(screen.queryByRole('complementary', { name: 'Doc' })).not.toBeInTheDocument()
    expect(screen.getByText('Doc')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(SLIDE_DURATION_MS)
    })
    expect(screen.queryByText('Doc')).not.toBeInTheDocument()
  })

  it('slides away a panel that was opened after the first render', () => {
    const { rerender } = render(<Panel open={false} />)
    rerender(<Panel open />)
    rerender(<Panel open={false} />)

    expect(screen.getByText('Doc')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(SLIDE_DURATION_MS)
    })
    expect(screen.queryByText('Doc')).not.toBeInTheDocument()
  })

  it('closes at once when it does not slide', () => {
    const { rerender } = render(
      <SlidePanel open side='left' widthClass='w-64' animate={false} title='Screens' onClose={() => {}}>
        Screens
      </SlidePanel>
    )
    rerender(
      <SlidePanel open={false} side='left' widthClass='w-64' animate={false} title='Screens' onClose={() => {}}>
        Screens
      </SlidePanel>
    )

    expect(screen.queryByText('Screens')).not.toBeInTheDocument()
  })

  it('turns back when reopened while closing', () => {
    const { rerender } = render(<Panel open />)
    rerender(<Panel open={false} />)
    act(() => {
      vi.advanceTimersByTime(SLIDE_DURATION_MS / 2)
    })

    rerender(<Panel open />)
    act(() => {
      vi.advanceTimersByTime(SLIDE_DURATION_MS)
    })

    expect(screen.getByRole('complementary', { name: 'Doc' })).toBeInTheDocument()
  })

  describe('on a phone', () => {
    it('covers the viewer under its title, with a button that closes it', () => {
      usePhoneWindow()
      const onClose = vi.fn()
      render(
        <SlidePanel open side='right' widthClass='w-96' title='Docs' onClose={onClose}>
          <aside aria-label='Doc'>Doc</aside>
        </SlidePanel>
      )

      const panel = screen.getByRole('dialog', { name: 'Docs' })
      expect(panel).toHaveClass('absolute', 'inset-0')
      expect(panel).toContainElement(screen.getByRole('complementary', { name: 'Doc' }))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(onClose).toHaveBeenCalledOnce()
    })

    it('has no title or button in a wide window', () => {
      render(<Panel open />)

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    })

    it('slides away as it closes, even where a wide panel would not', () => {
      usePhoneWindow()
      const panel = (open: boolean) => (
        <SlidePanel open={open} side='left' widthClass='w-64' animate={false} title='Screens' onClose={() => {}}>
          Screens list
        </SlidePanel>
      )
      const { rerender } = render(panel(true))
      rerender(panel(false))

      expect(screen.getByText('Screens list')).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(SLIDE_DURATION_MS)
      })
      expect(screen.queryByText('Screens list')).not.toBeInTheDocument()
    })
  })
})
