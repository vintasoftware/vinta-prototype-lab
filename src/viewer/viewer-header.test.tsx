import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { buildPrototypes } from '../lib/discovery'
import { ViewerHeader, type ViewerHeaderProps } from './viewer-header'

const prototypes = buildPrototypes({
  docs: { '../../prototypes/booking/prototype.md': '---\ntitle: Booking\nentry: home\n---\n' },
  annotations: {},
  screens: { '../../prototypes/booking/screens/10-home.tsx': { default: () => null } },
})

function renderHeader(props: Partial<ViewerHeaderProps> = {}) {
  render(
    <ViewerHeader
      prototypes={prototypes}
      slug='booking'
      onOpenPrototype={vi.fn()}
      toggles={{ notes: true, hotspots: false, inspect: false, canvas: false, arrows: false, screens: true, doc: true }}
      onToggle={vi.fn()}
      noteCount={0}
      canGoBack={false}
      onBack={vi.fn()}
      onRestart={vi.fn()}
      device={{
        frame: undefined,
        onFrame: vi.fn(),
        defaultSize: { width: 1280, height: 820 },
        defaultName: 'Desktop default',
        zoom: 'fit',
        onZoom: vi.fn(),
      }}
      {...props}
    />
  )
}

describe('ViewerHeader', () => {
  it('shows the viewport switcher, with the device toolbar under Custom size', async () => {
    renderHeader({ viewport: 'desktop', onViewportChange: vi.fn() })

    expect(screen.getByRole('tab', { name: 'Desktop' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('combobox', { name: 'Device' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Custom size' }))
    expect(screen.getByRole('combobox', { name: 'Device' })).toBeInTheDocument()
  })

  it('keeps the device toolbar when the switcher is turned off', async () => {
    renderHeader()
    await userEvent.click(screen.getByRole('button', { name: 'Custom size' }))

    expect(screen.queryByRole('tab', { name: 'Desktop' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Device' })).toBeInTheDocument()
  })

  it('links to the tour player only when the project has built one', () => {
    renderHeader()
    expect(screen.queryByRole('link', { name: 'Tours' })).not.toBeInTheDocument()
  })

  it('opens the tour player in a new tab', () => {
    renderHeader({ playerHref: 'acme.html' })

    const link = screen.getByRole('link', { name: 'Tours' })
    expect(link).toHaveAttribute('href', 'acme.html')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('offers Full-screen only when there is a screen to present', async () => {
    const onPresent = vi.fn()
    renderHeader({ onPresent })

    await userEvent.click(screen.getByRole('button', { name: 'View' }))
    await userEvent.click(screen.getByRole('button', { name: 'Full-screen' }))

    expect(onPresent).toHaveBeenCalledOnce()
  })

  it('leaves Full-screen out without one', async () => {
    renderHeader()
    await userEvent.click(screen.getByRole('button', { name: 'View' }))

    expect(screen.queryByRole('button', { name: 'Full-screen' })).not.toBeInTheDocument()
  })
})
