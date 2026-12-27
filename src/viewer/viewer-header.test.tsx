import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { usePhoneWindow } from '../../test/phone-window'
import { buildPrototypes } from '../lib/discovery'
import { ViewerHeader, type ViewerHeaderProps } from './viewer-header'

const prototypes = buildPrototypes({
  docs: { '../../prototypes/booking/prototype.md': '---\ntitle: Booking\nentry: home\n---\n' },
  annotations: {},
  screens: { '../../prototypes/booking/screens/10-home.tsx': { default: () => null } },
})

const versions = [{ id: 'v1', label: 'V1: First cut', short: 'V1' }]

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

  describe('on a phone', () => {
    it('shows Custom size, View and Inspect as icons that keep their names', () => {
      usePhoneWindow()
      renderHeader()

      for (const name of ['Custom size', 'View', 'Inspect']) {
        expect(screen.getByRole('button', { name })).toHaveTextContent('')
      }
    })

    it('leaves out the Mobile, Tablet and Desktop switcher: Custom size sets the size there', () => {
      usePhoneWindow()
      renderHeader({ viewport: 'mobile', onViewportChange: vi.fn() })

      expect(screen.queryByRole('tab')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Custom size' })).toBeInTheDocument()
    })

    it('opens Custom size as a sheet', async () => {
      usePhoneWindow()
      renderHeader()

      await userEvent.click(screen.getByRole('button', { name: 'Custom size' }))

      expect(screen.getByRole('dialog', { name: 'Custom size' })).toHaveClass('prototype-lab-sheet')
      expect(screen.getByRole('combobox', { name: 'Device' })).toBeInTheDocument()
    })

    it('keeps every control of the wide header', () => {
      usePhoneWindow()
      renderHeader({ playerHref: 'acme.html' })

      for (const name of ['Hide the screens panel', 'Hide the doc panel', 'Back', 'Restart']) {
        expect(screen.getByRole('button', { name })).toBeInTheDocument()
      }
      expect(screen.getByRole('combobox', { name: 'Prototype' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Tours' })).toHaveAttribute('href', 'acme.html')
    })

    it('has the logo in the bar, and the pickers under it as links', () => {
      usePhoneWindow()
      renderHeader({ versions })

      const bar = screen.getByRole('banner')
      expect(within(bar).getByRole('img', { name: 'Vinta' })).toBeInTheDocument()
      expect(within(bar).queryByRole('combobox')).not.toBeInTheDocument()

      const pickers = within(screen.getByRole('navigation', { name: 'Prototype and version' }))
      expect(pickers.getByRole('combobox', { name: 'Prototype' })).toHaveAttribute('data-variant', 'link')
      expect(pickers.getByRole('combobox', { name: 'Prototype' })).toHaveTextContent('Booking')
      // With no box to say what it picks, All says so itself.
      expect(pickers.getByRole('combobox', { name: 'Version' })).toHaveTextContent('All versions')
    })

    it('names the picked version in its link', () => {
      usePhoneWindow()
      renderHeader({ versions, version: 'v1' })

      expect(screen.getByRole('combobox', { name: 'Version' })).toHaveTextContent('V1: First cut')
    })

    it('leaves the version link out of a prototype with no versions', () => {
      usePhoneWindow()
      renderHeader()

      expect(screen.queryByRole('combobox', { name: 'Version' })).not.toBeInTheDocument()
    })

    it('opens the prototype list as a sheet from its link', async () => {
      usePhoneWindow()
      renderHeader()

      await userEvent.click(screen.getByRole('combobox', { name: 'Prototype' }))

      expect(screen.getByRole('dialog', { name: 'Prototype' })).toHaveClass('prototype-lab-sheet')
      expect(screen.getByRole('option', { name: /Booking/ })).toBeInTheDocument()
    })

    it('leaves the logo out when embedded', () => {
      usePhoneWindow()
      renderHeader({ embedded: true })

      expect(screen.queryByRole('img', { name: 'Vinta' })).not.toBeInTheDocument()
    })
  })

  it('keeps the pickers in the bar, as boxed buttons, in a wide window', () => {
    renderHeader({ versions })

    const bar = within(screen.getByRole('banner'))
    expect(bar.getByRole('combobox', { name: 'Prototype' })).toHaveAttribute('data-variant', 'outline')
    expect(bar.getByRole('combobox', { name: 'Version' })).toHaveTextContent(/^All$/)
    expect(screen.queryByRole('navigation', { name: 'Prototype and version' })).not.toBeInTheDocument()
  })
})
