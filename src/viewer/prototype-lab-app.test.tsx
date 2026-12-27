import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePhoneWindow } from '../../test/phone-window'
import { anchor } from '../components/anchor'
import { ScreenLink } from '../components/screen-link'
import { type AnnotationEdit, applyAnnotationEdit } from '../lib/annotation-edit'
import { buildPrototypes } from '../lib/discovery'
import type { CustomPanelTab, PanelTabProps } from './lab-api'
import { PrototypeLabApp } from './prototype-lab-app'

function HomeScreen() {
  return (
    <div>
      <h1>Good morning</h1>
      <span data-slot='badge' {...anchor('task-count')}>
        2 tasks
      </span>
      <span data-slot='card-title' data-proto-src='prototypes/booking/screens/10-home.tsx:4:6'>
        Unnamed
      </span>
      <span data-slot='separator' data-proto-src='prototypes/booking/screens/10-home.tsx:9:6'>
        Second thing
      </span>
      <span data-slot='separator' data-proto-src='prototypes/booking/screens/10-home.tsx:12:6'>
        Second thing
      </span>
      <ScreenLink to='review' anchorId='book-follow-up'>
        Book a visit
      </ScreenLink>
    </div>
  )
}

const ReviewScreen = () => <h1>Review your visit</h1>
const ReviewEmptyScreen = () => <h1>Nothing to review</h1>

const prototypes = buildPrototypes({
  docs: {
    '../../prototypes/booking/prototype.md':
      '---\ntitle: Booking\nsummary: How a patient books a visit.\nentry: home\n---\n\n## The flow\n\nStart on home.',
  },
  annotations: {
    '../../prototypes/booking/annotations.json': {
      notes: [
        { id: 'n1', screen: 'home', target: 'book-follow-up', title: 'One filled button per screen' },
        { id: 'n2', screen: 'review', target: 'summary', kind: 'flow', title: 'Repeats the review line for line' },
      ],
    },
  },
  screens: {
    '../../prototypes/booking/screens/10-home.tsx': { default: HomeScreen },
    '../../prototypes/booking/screens/20-review.tsx': { default: ReviewScreen },
    '../../prototypes/booking/screens/20-review.empty.tsx': { default: ReviewEmptyScreen },
  },
})

/** The viewer opens with the doc panel shut; the doc and comment tests start with it open. */
async function renderWithDocPanel(ui: Parameters<typeof render>[0]) {
  const result = render(ui)
  await userEvent.click(screen.getByRole('button', { name: 'Show the doc panel' }))
  return result
}

const openView = () => userEvent.click(screen.getByRole('button', { name: 'View' }))
const openCustomSize = () => userEvent.click(screen.getByRole('button', { name: 'Custom size' }))

describe('PrototypeLabApp', () => {
  beforeEach(() => {
    window.location.hash = ''
    // The viewer reads Storybook's index to link components to their pages. Storybook is not
    // running here, which is also the common case for a person opening the viewer on its own.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Storybook is not running')))
    )
  })

  it('opens on the entry screen the doc names', () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
  })

  it('follows a link in the prototype and comes back', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))
    expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
  })

  it('lists the states of the open screen and shows the one picked', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const screens = screen.getByRole('navigation', { name: 'Screens' })

    await userEvent.click(within(screens).getByRole('button', { name: /Review/ }))
    await userEvent.click(within(screens).getByRole('button', { name: 'Empty' }))

    expect(screen.getByRole('heading', { name: 'Nothing to review' })).toBeInTheDocument()
  })

  it('shows the prototype document beside the screen', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)

    expect(screen.getByRole('heading', { name: 'Booking' })).toBeInTheDocument()
    expect(screen.getByText('How a patient books a visit.')).toBeInTheDocument()
    expect(screen.getByText('Start on home.')).toBeInTheDocument()
  })

  it('shows the comments written for the open screen', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))

    expect(screen.getByText('One filled button per screen')).toBeInTheDocument()
    expect(screen.queryByText('Repeats the review line for line')).not.toBeInTheDocument()
  })

  it('says the prototype loaded cleanly when it has no problems', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('tab', { name: /Problems/ }))

    expect(screen.getByText('Nothing to fix — the prototype loaded cleanly.')).toBeInTheDocument()
  })

  it('writes the open screen into the URL so it can be linked to', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

    expect(window.location.hash).toBe('#/p/booking/review')
  })

  it('lists the components of the screen on stage', () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    expect(within(tree).getByRole('button', { name: 'h1' })).toBeInTheDocument()
    expect(within(tree).getByRole('button', { name: 'Badge #task-count' })).toBeInTheDocument()
  })

  it('picks the clicked component in the tree while inspecting, and does not navigate', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('button', { name: 'Inspect' }))
    await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

    const tree = screen.getByRole('list', { name: 'Components' })

    expect(within(tree).getByRole('button', { name: 'button #book-follow-up' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
  })

  it('picks the nearest component when the click lands on something inside it', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('button', { name: 'Inspect' }))
    await userEvent.click(screen.getByText('2 tasks'))

    const tree = screen.getByRole('list', { name: 'Components' })

    expect(within(tree).getByRole('button', { name: 'Badge #task-count' })).toHaveAttribute('aria-current', 'true')
  })

  it('follows the link again once inspecting is off', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('button', { name: 'Inspect' }))
    await userEvent.click(screen.getByRole('button', { name: 'Inspect' }))
    await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

    expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()
  })

  it('drops the picked component when the screen changes', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = () => screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree()).getByRole('button', { name: 'h1' }))
    expect(within(tree()).getByRole('button', { name: 'h1' })).toHaveAttribute('aria-current', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

    expect(within(tree()).getByRole('button', { name: 'h1' })).not.toHaveAttribute('aria-current')
  })

  it('links a component in the tree to its Storybook page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              entries: {
                'design-system-atoms--badges': {
                  id: 'design-system-atoms--badges',
                  title: 'Design System/Atoms',
                  name: 'Badges',
                  type: 'story',
                },
              },
            }),
        })
      )
    )

    render(<PrototypeLabApp prototypes={prototypes} />)

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Open Badge in Storybook' })).toHaveAttribute(
        'href',
        'http://localhost:6006/?path=/story/design-system-atoms--badges'
      )
    })
  })

  it('says how to start Storybook when its pages cannot be reached', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await waitFor(() => {
      expect(screen.getByText(/Nothing is serving Storybook at/)).toBeInTheDocument()
    })
  })

  it('says the port is serving another project rather than showing nothing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              entries: {
                'billing-invoices--paid': {
                  id: 'billing-invoices--paid',
                  title: 'Billing/Invoices',
                  name: 'Paid',
                  type: 'story',
                },
              },
            }),
        })
      )
    )

    render(<PrototypeLabApp prototypes={prototypes} storybook={{ marker: 'Design System' }} />)

    await waitFor(() => {
      expect(screen.getByText(/serving another project's Storybook/)).toBeInTheDocument()
    })
    expect(screen.queryByRole('link', { name: /in Storybook/ })).not.toBeInTheDocument()
  })

  it('reads no Storybook and says nothing about it when Storybook is turned off', async () => {
    const fetch = vi.fn(() => Promise.reject(new Error('Storybook is not running')))
    vi.stubGlobal('fetch', fetch)

    render(<PrototypeLabApp prototypes={prototypes} storybook={false} />)

    await screen.findByRole('button', { name: 'View' })
    expect(fetch).not.toHaveBeenCalled()
    expect(screen.queryByText(/Nothing is serving Storybook at/)).not.toBeInTheDocument()
  })

  it('looks for Storybook at the configured URL', async () => {
    const fetch = vi.fn(() => Promise.reject(new Error('Storybook is not running')))
    vi.stubGlobal('fetch', fetch)

    render(<PrototypeLabApp prototypes={prototypes} storybook={{ url: 'http://localhost:6100' }} />)

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('http://localhost:6100/index.json', expect.anything())
    })
  })

  it('switches the frame between viewports from the header', async () => {
    const { container } = render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Mobile' }))

    expect(container.querySelector('[data-viewport]')).toHaveAttribute('data-viewport', 'mobile')
  })

  it('offers no viewport switcher when it is turned off, drawing the screen in its own viewport', () => {
    const { container } = render(<PrototypeLabApp prototypes={prototypes} viewportSwitcher={false} />)

    expect(screen.queryByRole('tab', { name: 'Mobile' })).not.toBeInTheDocument()
    expect(container.querySelector('[data-viewport]')).toHaveAttribute('data-viewport', 'desktop')
  })

  describe('the device toolbar', () => {
    const frameOf = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-viewport]')

    it('sizes the frame to a device and remembers it on the next visit', async () => {
      const first = render(<PrototypeLabApp prototypes={prototypes} />)
      await openCustomSize()

      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Device' }), 'iPad Air')

      expect(frameOf(first.container)).toHaveAttribute('data-viewport', 'tablet')
      expect(frameOf(first.container)?.style.width).toBe('820px')
      expect(screen.getByText('820 × 1180 · iPad Air · 100%')).toBeInTheDocument()
      first.unmount()

      const next = render(<PrototypeLabApp prototypes={prototypes} />)
      await openCustomSize()

      expect(screen.getByRole('combobox', { name: 'Device' })).toHaveValue('ipad-air')
      expect(frameOf(next.container)?.style.width).toBe('820px')
    })

    it("goes back to the screen's default size on a double click on a frame handle", async () => {
      const { container } = render(<PrototypeLabApp prototypes={prototypes} />)
      await openCustomSize()
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Device' }), 'iPhone SE')
      expect(frameOf(container)).toHaveAttribute('data-viewport', 'mobile')

      await userEvent.dblClick(screen.getByRole('separator', { name: 'Frame width' }))
      await openCustomSize()

      expect(screen.getByRole('combobox', { name: 'Device' })).toHaveValue('default')
      expect(frameOf(container)).toHaveAttribute('data-viewport', 'desktop')
      expect(frameOf(container)?.style.width).toBe('1280px')
      expect(screen.getByText('1280 × 820 · desktop default · 100%')).toBeInTheDocument()
    })

    it('names a turned device by its orientation', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      await openCustomSize()
      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Device' }), 'iPad Air')

      await userEvent.click(screen.getByRole('button', { name: 'Rotate' }))

      expect(screen.getByText('1180 × 820 · iPad Air landscape · 100%')).toBeInTheDocument()
    })

    it('works beside the viewport switcher, each following the other', async () => {
      const { container } = render(<PrototypeLabApp prototypes={prototypes} />)
      await openCustomSize()

      await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Device' }), 'iPad mini')
      expect(screen.getByRole('tab', { name: 'Tablet' })).toHaveAttribute('aria-selected', 'true')

      await userEvent.click(screen.getByRole('tab', { name: 'Mobile' }))
      await openCustomSize()
      expect(screen.getByRole('combobox', { name: 'Device' })).toHaveValue('default')
      expect(screen.getByRole('option', { name: 'Mobile default' })).toBeInTheDocument()
      expect(frameOf(container)?.style.width).toBe('390px')
    })

    it('shows without the viewport switcher too', async () => {
      render(<PrototypeLabApp prototypes={prototypes} viewportSwitcher={false} />)
      await openCustomSize()

      expect(screen.getByRole('combobox', { name: 'Device' })).toBeInTheDocument()
    })
  })

  describe('presenting', () => {
    afterEach(() => window.history.replaceState(null, '', '/'))

    it('shows only the screen on P, and puts the viewer back on Esc', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      const entries = window.history.length

      await userEvent.keyboard('p')

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Stop presenting' })).toBeInTheDocument()
      expect(screen.queryByRole('banner')).not.toBeInTheDocument()
      expect(window.location.search).toBe('?present')

      await userEvent.keyboard('{Escape}')

      expect(screen.queryByRole('button', { name: 'Stop presenting' })).not.toBeInTheDocument()
      expect(screen.getByRole('banner')).toBeInTheDocument()
      expect(window.location.search).toBe('')
      expect(window.history.length).toBe(entries)
    })

    it('keeps ?theme= in the address through a click to another screen, presenting and back', async () => {
      window.history.replaceState(null, '', '/?theme=dark')
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))
      expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()
      expect(window.location.hash).toBe('#/p/booking/review')
      expect(window.location.search).toBe('?theme=dark')

      await userEvent.keyboard('p')
      expect(screen.getByRole('button', { name: 'Stop presenting' })).toBeInTheDocument()
      expect(window.location.search).toBe('?theme=dark&present')

      await userEvent.keyboard('{Escape}')
      expect(window.location.search).toBe('?theme=dark')
      expect(window.location.hash).toBe('#/p/booking/review')
    })

    it('hides the logo and name with ?embed in the address, and keeps the rest of the header', () => {
      window.history.replaceState(null, '', '/?embed')
      render(<PrototypeLabApp prototypes={prototypes} />)

      expect(screen.getByRole('banner')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'View' })).toBeInTheDocument()
      expect(screen.queryByText('Prototype Lab')).not.toBeInTheDocument()
      expect(screen.queryByRole('img', { name: 'Vinta' })).not.toBeInTheDocument()
    })

    it('passes ?embed and ?theme= on to the tour player', () => {
      window.history.replaceState(null, '', '/?embed&theme=dark')
      render(<PrototypeLabApp prototypes={prototypes} player='tours.html' />)

      expect(screen.getByRole('link', { name: 'Tours' })).toHaveAttribute('href', 'tours.html?embed&theme=dark')
    })

    it('shows the name without ?embed', () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      expect(screen.getByText('Prototype Lab')).toBeInTheDocument()
    })

    it("leaves the viewer's other keys alone while presenting", async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.keyboard('pf{Escape}')

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
      expect(screen.queryByRole('article', { name: 'Home' })).not.toBeInTheDocument()
    })

    it('keeps presenting on an Esc the screen used for itself, as a dialog closing does', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.keyboard('p')
      // Radix dialogs, popovers and selects take Esc on the document first and cancel it.
      const closeDialog = (event: KeyboardEvent) => event.preventDefault()
      document.addEventListener('keydown', closeDialog, { capture: true, once: true })

      await userEvent.keyboard('{Escape}')

      expect(screen.getByRole('button', { name: 'Stop presenting' })).toBeInTheDocument()
    })

    it('starts from the View menu and keeps the links between screens working', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await openView()
      await userEvent.click(screen.getByRole('button', { name: 'Full-screen' }))
      await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

      expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Stop presenting' })).toBeInTheDocument()
    })

    it('opens straight into presenting with ?present in the address', () => {
      window.history.replaceState(null, '', '/?present')

      render(<PrototypeLabApp prototypes={prototypes} />)

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Stop presenting' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
    })

    it('presents at the size chosen in the viewer', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.click(screen.getByRole('tab', { name: 'Mobile' }))
      await userEvent.keyboard('p')

      const frame = screen.getByTestId('presenting-frame')
      expect(frame.style.width).toBe('390px')
      expect(frame.style.height).toBe('844px')
      expect(within(frame).getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
    })

    it('fills the window with ?present=fill in the address', () => {
      window.history.replaceState(null, '', '/?present=fill')

      render(<PrototypeLabApp prototypes={prototypes} />)

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
      expect(screen.queryByTestId('presenting-frame')).not.toBeInTheDocument()
    })

    it('shows none of the viewer around the screen', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.keyboard('p')

      expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: /Comments/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('separator', { name: 'Frame width' })).not.toBeInTheDocument()
    })
  })

  it('shows the canvas and opens a screen from one of its frames', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await openView()
    await userEvent.click(screen.getByRole('button', { name: 'Canvas' }))

    const home = await screen.findByRole('article', { name: 'Home' })
    expect(screen.getByRole('region', { name: 'Canvas' })).toHaveFocus()
    const rows = within(home).getByRole('list')
    expect(within(rows).getByText('Book a visit')).toBeInTheDocument()
    expect(within(rows).getByText('Review')).toBeInTheDocument()

    await userEvent.dblClick(screen.getByRole('button', { name: 'Review · Empty' }))

    expect(screen.getByRole('heading', { name: 'Nothing to review' })).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: 'Home' })).not.toBeInTheDocument()
  })

  it('opens the canvas with v, and picking a frame puts its screen in the URL', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.keyboard('v')
    await userEvent.click(await screen.findByRole('button', { name: 'Review · Empty' }))

    expect(window.location.hash).toBe('#/p/booking/review/empty')
    expect(screen.getByRole('button', { name: 'Review · Empty' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.keyboard('v')

    expect(screen.getByRole('heading', { name: 'Nothing to review' })).toBeInTheDocument()
  })

  it('turns the arrows off and on with a, only on the canvas', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.keyboard('a')
    await userEvent.keyboard('v')
    const arrows = await screen.findByRole('button', { name: 'Arrows' })
    expect(arrows).toHaveAttribute('aria-pressed', 'true')

    await userEvent.keyboard('a')

    expect(arrows).toHaveAttribute('aria-pressed', 'false')
  })

  it('opens a comment in the Comments panel from a pin on a frame', async () => {
    // happy-dom lays nothing out; give every element a box so the pins have somewhere to go.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 10, y: 10, width: 50, height: 20 })
    )
    // happy-dom's IntersectionObserver never reports; without one every frame counts as in view.
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<PrototypeLabApp prototypes={prototypes} />)

    // Showing the comments opens the panel, so it is closed again for the pin to open.
    await userEvent.keyboard('c]v')
    await screen.findByRole('article', { name: 'Home' })
    await userEvent.click(await screen.findByRole('button', { name: 'Note 1: One filled button per screen' }))

    expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
    expect(within(screen.getByRole('tabpanel')).getByText('One filled button per screen')).toBeInTheDocument()
  })

  it('toggles the canvas with the f key and empties the component tree while it is open', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.keyboard('f')

    await screen.findByRole('article', { name: 'Home' })
    expect(screen.getByText('Nothing to show for this screen.')).toBeInTheDocument()

    await userEvent.keyboard('f')

    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Components' })).toBeInTheDocument()
  })

  it('closes and reopens the screens panel from the header', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('button', { name: 'Hide the screens panel' }))

    expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Components' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show the screens panel' }))

    expect(screen.getByRole('navigation', { name: 'Screens' })).toBeInTheDocument()
  })

  it('opens the side panels as they were left, so a reload keeps them', async () => {
    const first = await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Hide the screens panel' }))
    first.unmount()

    render(<PrototypeLabApp prototypes={prototypes} />)

    expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows the Doc tab when the remembered tab is one the project no longer has', () => {
    localStorage.setItem('prototype-lab.panels', JSON.stringify({ screens: true, doc: true, tab: 'removed-tab' }))

    render(<PrototypeLabApp prototypes={prototypes} />)

    expect(screen.getByRole('tab', { name: 'Doc' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens with the doc panel shut and the comments hidden', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    expect(screen.queryByRole('tab', { name: 'Doc' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
    await openView()
    expect(screen.getByRole('button', { name: 'Comments' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('opens and closes the doc panel from the header', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)

    expect(screen.getByRole('tab', { name: 'Doc' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Hide the doc panel' }))

    expect(screen.queryByRole('tab', { name: 'Doc' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('How a patient books a visit.')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show the doc panel' }))

    expect(screen.getByRole('tab', { name: 'Doc' })).toBeInTheDocument()
  })

  it('closes each panel with its own bracket key, leaving the other one open', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)

    // `[[` types one `[`: user-event reads a lone bracket as the start of a key descriptor.
    await userEvent.keyboard('[[')

    expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Doc' })).toBeInTheDocument()

    await userEvent.keyboard(']')

    expect(screen.queryByRole('tab', { name: 'Doc' })).not.toBeInTheDocument()

    await userEvent.keyboard('[[')
    await userEvent.keyboard(']')

    expect(screen.getByRole('navigation', { name: 'Screens' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Doc' })).toBeInTheDocument()
  })

  it('opens with the component a link names already picked', async () => {
    window.location.hash = '#/p/booking/home?component=task-count'

    render(<PrototypeLabApp prototypes={prototypes} />)

    const tree = await screen.findByRole('list', { name: 'Components' })

    expect(within(tree).getByRole('button', { name: 'Badge #task-count' })).toHaveAttribute('aria-current', 'true')
  })

  it('opens on a component named by where it sits, for one that carries no semantic id', async () => {
    window.location.hash = '#/p/booking/home?component=%2Fh1'

    render(<PrototypeLabApp prototypes={prototypes} />)

    const tree = await screen.findByRole('list', { name: 'Components' })

    expect(within(tree).getByRole('button', { name: 'h1' })).toHaveAttribute('aria-current', 'true')
  })

  it('puts the picked component in the URL, so the view can be pasted into a ticket', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))

    expect(window.location.hash).toBe('#/p/booking/home?component=task-count')

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))

    expect(window.location.hash).toBe('#/p/booking/home')
  })

  it('drops the component from the URL when the flow moves to another screen', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))
    await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

    expect(window.location.hash).toBe('#/p/booking/review')
  })

  it('says so when a link names a component this screen does not have', async () => {
    window.location.hash = '#/p/booking/home?component=confirm-booking'

    render(<PrototypeLabApp prototypes={prototypes} />)

    expect(await screen.findByText(/which this screen does not have/)).toBeInTheDocument()
    expect(screen.getByText('confirm-booking')).toBeInTheDocument()
  })

  it('opens the Comments tab as the comments are turned on, and leaves the panel open after', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)

    await openView()
    await userEvent.click(screen.getByRole('button', { name: 'Comments' }))
    expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(screen.getByRole('tab', { name: 'Doc' }))
    await userEvent.keyboard('c')
    expect(screen.getByRole('tab', { name: 'Doc' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('c')
    expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
  })

  describe("the picked element's comment button", () => {
    beforeEach(() => {
      // happy-dom lays nothing out, and the label is drawn under the element's box.
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 10, y: 10, width: 50, height: 20 })
      )
    })

    it('opens the comment form with the cursor in Title, again if it is already open', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(screen.getByRole('button', { name: 'Badge #task-count' }))
      const comment = await screen.findByRole('button', { name: 'Comment on Badge' })

      await userEvent.click(comment)
      expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByLabelText('Title')).toHaveFocus()

      await userEvent.type(screen.getByLabelText('Detail'), 'c')
      await userEvent.click(comment)
      expect(screen.getByLabelText('Title')).toHaveFocus()
      expect(screen.getByLabelText('Detail')).toHaveValue('c')
    })

    it('leaves the focus alone when the tab is only come back to', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(screen.getByRole('button', { name: 'Badge #task-count' }))
      await userEvent.click(await screen.findByRole('button', { name: 'Comment on Badge' }))

      await userEvent.click(screen.getByRole('tab', { name: 'Doc' }))
      await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))

      expect(screen.getByLabelText('Title')).not.toHaveFocus()
    })
  })

  it('copies a link to the picked component', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })

    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))
    await userEvent.click(within(tree).getByRole('button', { name: 'Copy a link to Badge' }))

    expect(writeText).toHaveBeenCalledWith(window.location.href)
    expect(window.location.href).toContain('?component=task-count')
  })

  it('writes a comment on the picked component through the dev server', async () => {
    const saved: unknown[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: { body: string }) => {
        if (!url.includes('__annotations')) {
          return Promise.reject(new Error('Storybook is not running'))
        }
        const payload = JSON.parse(init.body) as { edit: { note: unknown } }
        saved.push(payload.edit.note)
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ notes: [payload.edit.note] }) })
      })
    )

    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))
    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Comment on task-count' }))
    await userEvent.type(screen.getByLabelText('Title'), 'Hide the badge at zero')
    await userEvent.type(screen.getByLabelText('Author'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Save comment' }))

    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]).toEqual({
      id: 'hide-the-badge-at-zero',
      target: 'task-count',
      screen: 'home',
      kind: 'spec',
      title: 'Hide the badge at zero',
      author: 'Ana',
      status: 'open',
    })
  })

  describe('a comment on a component with no name of its own', () => {
    /** Every request the viewer makes of the dev server, in order. */
    let sent: { endpoint: string; body: { source?: string; id?: string; edit?: { note: { target: string } } } }[]

    beforeEach(() => {
      sent = []
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string, init: { body: string }) => {
          const endpoint = ['__annotations', '__name-element'].find(name => url.includes(name))
          if (endpoint === undefined) {
            return Promise.reject(new Error('Storybook is not running'))
          }
          const body = JSON.parse(init.body) as (typeof sent)[number]['body']
          sent.push({ endpoint, body })
          const notes = body.edit === undefined ? [] : [body.edit.note]
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ notes }) })
        })
      )
    })

    const openComposer = async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      const tree = screen.getByRole('list', { name: 'Components' })
      await userEvent.click(within(tree).getByRole('button', { name: 'CardTitle' }))
      await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Comment on /CardTitle' }))
    }

    it('names the component first, then points the comment at the name', async () => {
      await openComposer()
      expect(screen.getByLabelText('Name this element')).toHaveValue('unnamed')

      await userEvent.type(screen.getByLabelText('Title'), 'Say what the total counts')
      await userEvent.click(screen.getByRole('button', { name: 'Save comment' }))

      await waitFor(() => expect(sent).toHaveLength(2))
      expect(sent[0]).toEqual({
        endpoint: '__name-element',
        body: { source: 'prototypes/booking/screens/10-home.tsx:4:6', id: 'unnamed' },
      })
      expect(sent[1]?.endpoint).toBe('__annotations')
      expect(sent[1]?.body.edit?.note.target).toBe('unnamed')
    })

    it.each([
      ['cleared', ''],
      ['left blank', '   '],
    ])('pins the comment by position when the name is %s, leaving the screen alone', async (_, name) => {
      await openComposer()

      await userEvent.clear(screen.getByLabelText('Name this element'))
      if (name !== '') {
        await userEvent.type(screen.getByLabelText('Name this element'), name)
      }
      // The heading says what the comment will point at, which is now the component's place.
      expect(screen.getByText('New comment on', { exact: false })).toHaveTextContent('New comment on /CardTitle')

      await userEvent.type(screen.getByLabelText('Title'), 'Say what the total counts')
      await userEvent.click(screen.getByRole('button', { name: 'Save comment' }))

      await waitFor(() => expect(sent).toHaveLength(1))
      expect(sent[0]?.endpoint).toBe('__annotations')
      expect(sent[0]?.body.edit?.note.target).toBe('/CardTitle')
      expect(await screen.findByText('Say what the total counts')).toBeInTheDocument()
      expect(screen.queryByText('That request is not one this endpoint takes.')).not.toBeInTheDocument()
    })
  })

  it('edits, resolves and deletes a comment through the dev server', async () => {
    const sent: { op: string; note?: { title?: string; status?: string }; id?: string }[] = []
    let notes = prototypes[0]?.annotations ?? []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: { body: string }) => {
        if (!url.includes('__annotations')) {
          return Promise.reject(new Error('Storybook is not running'))
        }
        const edit = (JSON.parse(init.body) as { edit: AnnotationEdit }).edit
        sent.push(edit as (typeof sent)[number])
        // The real server answers with the file as it now stands, and the panel renders that.
        notes = applyAnnotationEdit(notes, edit)
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ notes }) })
      })
    )

    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Only one filled button')
    await userEvent.click(screen.getByRole('button', { name: 'Save comment' }))

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.op).toBe('save')
    expect(sent[0]?.note?.title).toBe('Only one filled button')

    await userEvent.click(screen.getByRole('button', { name: 'Resolve' }))
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]?.note?.status).toBe('resolved')

    await userEvent.click(screen.getByRole('button', { name: /^Delete the comment/ }))
    await waitFor(() => expect(sent).toHaveLength(3))
    expect(sent[2]).toEqual({ op: 'delete', id: 'n1' })
  })

  describe('a comment typed and not saved', () => {
    const pick = (name: string) =>
      userEvent.click(within(screen.getByRole('list', { name: 'Components' })).getByRole('button', { name }))
    const openComments = () => userEvent.click(screen.getByRole('tab', { name: /Comments/ }))

    const startComment = async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await pick('Badge #task-count')
      await openComments()
      await userEvent.click(screen.getByRole('button', { name: 'Comment on task-count' }))
      await userEvent.type(screen.getByLabelText('Title'), 'Hide at zero')
      await userEvent.type(screen.getByLabelText('Detail'), 'It reads as an error.')
    }
    const expectDraft = () => {
      expect(screen.getByLabelText('Title')).toHaveValue('Hide at zero')
      expect(screen.getByLabelText('Detail')).toHaveValue('It reads as an error.')
    }

    it('is still there after a look at another tab', async () => {
      await startComment()

      await userEvent.click(screen.getByRole('tab', { name: 'Doc' }))
      expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
      await openComments()

      expectDraft()
    })

    it('is still there after the panel is closed and opened again', async () => {
      await startComment()

      await userEvent.click(screen.getByRole('button', { name: 'Hide the doc panel' }))
      await waitFor(() => expect(screen.queryByLabelText('Title')).not.toBeInTheDocument())
      await userEvent.click(screen.getByRole('button', { name: 'Show the doc panel' }))

      expectDraft()
    })

    it('stays with its component while another is picked', async () => {
      await startComment()

      await pick('CardTitle')
      expect(screen.getByLabelText('Title')).toHaveValue('')
      await pick('Badge #task-count')

      expectDraft()
    })

    it('is offered again after a visit to another screen', async () => {
      await startComment()
      const screens = screen.getByRole('navigation', { name: 'Screens' })

      await userEvent.click(within(screens).getByRole('button', { name: /Review/ }))
      expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
      await userEvent.click(within(screens).getByRole('button', { name: /Home/ }))
      await pick('Badge #task-count')
      await userEvent.click(screen.getByRole('button', { name: 'Continue the comment on task-count' }))

      expectDraft()
    })

    it('is thrown away by Cancel', async () => {
      await startComment()

      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      await userEvent.click(screen.getByRole('button', { name: 'Comment on task-count' }))

      expect(screen.getByLabelText('Title')).toHaveValue('')
    })

    it('is gone once saved, so the next comment starts empty', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) =>
          url.includes('__annotations')
            ? Promise.resolve({ ok: true, json: () => Promise.resolve({ notes: [] }) })
            : Promise.reject(new Error('Storybook is not running'))
        )
      )
      await startComment()

      await userEvent.click(screen.getByRole('button', { name: 'Save comment' }))
      await userEvent.click(await screen.findByRole('button', { name: 'Comment on task-count' }))

      expect(screen.getByLabelText('Title')).toHaveValue('')
    })

    it('keeps changes to an existing comment too', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await openComments()
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      await userEvent.type(screen.getByLabelText('Title'), ', always')

      await userEvent.click(screen.getByRole('tab', { name: 'Doc' }))
      await openComments()

      expect(screen.getByLabelText('Title')).toHaveValue('One filled button per screen, always')
    })

    const unsaved = () => screen.getByRole('region', { name: 'Unsaved comments' })

    it('is listed on every screen, and goes back to its own when continued', async () => {
      await startComment()
      expect(screen.queryByRole('region', { name: 'Unsaved comments' })).not.toBeInTheDocument()

      const screens = screen.getByRole('navigation', { name: 'Screens' })
      await userEvent.click(within(screens).getByRole('button', { name: /Review/ }))

      expect(screen.getByRole('tab', { name: /1 unsaved/ })).toBeInTheDocument()
      expect(within(unsaved()).getByText('Hide at zero')).toBeInTheDocument()
      expect(within(unsaved()).getByText('New comment on Home')).toBeInTheDocument()

      await userEvent.click(within(unsaved()).getByRole('button', { name: /^Continue/ }))

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
      expectDraft()
      expect(screen.queryByRole('region', { name: 'Unsaved comments' })).not.toBeInTheDocument()
    })

    it('goes back to an edited comment on another screen', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await openComments()
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      await userEvent.type(screen.getByLabelText('Title'), ', always')
      const screens = screen.getByRole('navigation', { name: 'Screens' })
      await userEvent.click(within(screens).getByRole('button', { name: /Review/ }))

      await userEvent.click(within(unsaved()).getByRole('button', { name: /^Continue/ }))

      expect(screen.getByText('Editing the comment on', { exact: false })).toBeInTheDocument()
      expect(screen.getByLabelText('Title')).toHaveValue('One filled button per screen, always')
    })

    it('can be discarded from the list', async () => {
      await startComment()
      await pick('CardTitle')

      await userEvent.click(within(unsaved()).getByRole('button', { name: /^Discard/ }))
      expect(screen.queryByRole('region', { name: 'Unsaved comments' })).not.toBeInTheDocument()
      await pick('Badge #task-count')

      expect(screen.getByLabelText('Title')).toHaveValue('')
    })

    it('is still listed after the page reloads', async () => {
      await startComment()
      cleanup()

      render(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(within(unsaved()).getByRole('button', { name: /^Continue/ }))

      expectDraft()
    })

    it('keeps its text on show when the screen it was written on is gone', async () => {
      await startComment()
      cleanup()

      render(<PrototypeLabApp prototypes={prototypes.map(each => ({ ...each, screens: each.screens.slice(1) }))} />)

      expect(within(unsaved()).getByText('It reads as an error.')).toBeInTheDocument()
      expect(within(unsaved()).queryByRole('button', { name: /^Continue/ })).not.toBeInTheDocument()
    })

    const leaving = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented ? 'asks' : 'leaves'
    }

    it('has the browser ask before the page is left, until nothing is unsaved', async () => {
      await startComment()
      expect(leaving()).toBe('asks')

      await userEvent.clear(screen.getByLabelText('Title'))
      expect(leaving()).toBe('asks')
      await userEvent.clear(screen.getByLabelText('Detail'))
      expect(leaving()).toBe('leaves')

      await userEvent.type(screen.getByLabelText('Title'), 'Again')
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(leaving()).toBe('leaves')
    })

    it('lets the dev server reload the page without asking, and asks again if it did not', async () => {
      await startComment()
      vi.useFakeTimers()

      window.dispatchEvent(new Event('prototype-lab:dev-reload'))
      expect(leaving()).toBe('leaves')

      vi.advanceTimersByTime(1000)
      expect(leaving()).toBe('asks')
    })
  })

  it('offers no way to write a comment with no component picked', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)

    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))

    expect(screen.getByRole('button', { name: 'Pick a component to comment on' })).toBeDisabled()
  })

  it('keeps what was typed and says why when the dev server refuses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('__annotations')
          ? Promise.resolve({
              ok: false,
              status: 400,
              json: () => Promise.resolve({ error: 'annotations.json is read-only' }),
            })
          : Promise.reject(new Error('Storybook is not running'))
      )
    )

    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))
    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Comment on task-count' }))
    await userEvent.type(screen.getByLabelText('Title'), 'Hide the badge at zero')
    await userEvent.click(screen.getByRole('button', { name: 'Save comment' }))

    expect(await screen.findByText('annotations.json is read-only')).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Hide the badge at zero')
  })

  it('names the picked element, writing the id into its screen', async () => {
    const named: { source?: string; id?: string }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: { body: string }) => {
        if (!url.includes('__name-element')) {
          return Promise.reject(new Error('Storybook is not running'))
        }
        named.push(JSON.parse(init.body) as (typeof named)[number])
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
      })
    )

    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'CardTitle' }))
    await userEvent.click(screen.getByRole('button', { name: 'Name this element' }))

    // The name is offered from what the element says, and can be changed before it is written.
    expect(screen.getByLabelText('Element name')).toHaveValue('unnamed')
    await userEvent.clear(screen.getByLabelText('Element name'))
    await userEvent.type(screen.getByLabelText('Element name'), 'task-total')
    await userEvent.click(screen.getByRole('button', { name: 'Name it' }))

    await waitFor(() => expect(named).toHaveLength(1))
    expect(named[0]).toEqual({ source: 'prototypes/booking/screens/10-home.tsx:4:6', id: 'task-total' })
    // The pick moves to the new id, so a link copied now is the durable one.
    await waitFor(() => expect(window.location.hash).toBe('#/p/booking/home?component=task-total'))
  })

  it('offers no name for an element the screen already names', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'Badge #task-count' }))

    expect(screen.queryByRole('button', { name: 'Name this element' })).not.toBeInTheDocument()
  })

  it('says why the name was refused, keeping the form open to fix it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('__name-element')
          ? Promise.resolve({
              ok: false,
              status: 409,
              json: () => Promise.resolve({ error: 'That element already carries a name.' }),
            })
          : Promise.reject(new Error('Storybook is not running'))
      )
    )

    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'CardTitle' }))
    await userEvent.click(screen.getByRole('button', { name: 'Name this element' }))
    await userEvent.click(screen.getByRole('button', { name: 'Name it' }))

    expect(await screen.findByText('That element already carries a name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Element name')).toBeInTheDocument()
  })

  it('offers the name of the element picked now, not the one picked when the form opened', async () => {
    await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })

    await userEvent.click(within(tree).getByRole('button', { name: 'CardTitle' }))
    await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Comment on /CardTitle' }))

    expect(screen.getByLabelText('Name this element')).toHaveValue('unnamed')

    // The composer stays open while the pick moves, so it has to follow the pick.
    await userEvent.click(within(tree).getAllByRole('button', { name: 'Separator' })[0] as HTMLElement)

    expect(screen.getByLabelText('Name this element')).toHaveValue('second-thing')
  })

  it('starts the name form again on an element that would be called the same thing', async () => {
    render(<PrototypeLabApp prototypes={prototypes} />)
    const tree = screen.getByRole('list', { name: 'Components' })
    // Two separators reading the same words: the suggestion cannot tell them apart, only the pick can.
    const separators = within(tree).getAllByRole('button', { name: 'Separator' })

    await userEvent.click(separators[0] as HTMLElement)
    await userEvent.click(screen.getByRole('button', { name: 'Name this element' }))
    await userEvent.clear(screen.getByLabelText('Element name'))
    await userEvent.type(screen.getByLabelText('Element name'), 'the-first-one')

    await userEvent.click(separators[1] as HTMLElement)

    // The form belongs to the element it was opened on, so the next one starts again.
    expect(screen.queryByLabelText('Element name')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Name this element' })).toBeInTheDocument()
  })

  describe('custom panel tabs', () => {
    function ControlTab({ api }: PanelTabProps) {
      return (
        <div>
          <p>On stage: {api.screenId}</p>
          <p>Viewport: {api.viewport}</p>
          <p>Picked note: {api.selectedNoteId ?? 'none'}</p>
          <button type='button' onClick={() => api.goToScreen('review')}>
            Jump to review
          </button>
          <button type='button' onClick={() => api.goToScreen('home')}>
            Jump home
          </button>
          <button
            type='button'
            onClick={() => {
              api.showScreen('review')
              api.selectNote('n2')
            }}
          >
            Open the review note
          </button>
          <button
            type='button'
            onClick={() => {
              api.pickComponent('book-follow-up')
            }}
          >
            Pick the button
          </button>
          <button type='button' onClick={() => api.composeComment()}>
            Comment from the tab
          </button>
          <button type='button' onClick={() => api.setViewport('mobile')}>
            Phone
          </button>
          <button type='button' onClick={() => api.openTab('doc')}>
            Read the doc
          </button>
        </div>
      )
    }

    const controlTab: CustomPanelTab = {
      id: 'control',
      label: api => `Control (${api.notes.length})`,
      component: ControlTab,
    }

    it('adds the tab after the built-in ones and gives it the viewer API', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} tabs={[controlTab]} />)

      const tabs = screen.getAllByRole('tab').map(trigger => trigger.textContent)
      expect(tabs.at(-1)).toBe('Control (1)')

      await userEvent.click(screen.getByRole('tab', { name: 'Control (1)' }))
      expect(screen.getByText('On stage: home')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Jump to review' }))
      expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()
      expect(screen.getByText('On stage: review')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Phone' }))
      expect(screen.getByText('Viewport: mobile')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Read the doc' }))
      expect(screen.getByRole('tab', { name: 'Doc' })).toHaveAttribute('aria-selected', 'true')
    })

    it('picks a note on another screen, and drops it once that screen is left', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} tabs={[controlTab]} />)
      await userEvent.click(screen.getByRole('tab', { name: /Control/ }))

      await userEvent.click(screen.getByRole('button', { name: 'Open the review note' }))
      expect(screen.getByText('On stage: review')).toBeInTheDocument()
      expect(screen.getByText('Picked note: n2')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Jump home' }))
      expect(screen.getByText('Picked note: none')).toBeInTheDocument()

      // Coming back does not bring the old pick back with it.
      await userEvent.click(screen.getByRole('button', { name: 'Jump to review' }))
      expect(screen.getByText('On stage: review')).toBeInTheDocument()
      expect(screen.getByText('Picked note: none')).toBeInTheDocument()
    })

    it('drops a pick when the address opens another prototype that reuses its id', async () => {
      const Home = () => <h1>Twin home</h1>
      const twins = buildPrototypes({
        docs: {
          '../../prototypes/alpha/prototype.md': '---\ntitle: Alpha\nentry: home\n---\n',
          '../../prototypes/beta/prototype.md': '---\ntitle: Beta\nentry: home\n---\n',
        },
        annotations: {
          '../../prototypes/alpha/annotations.json': {
            notes: [{ id: 'use-one-button', screen: 'home', target: 'cta', title: 'Alpha: use one button' }],
          },
          '../../prototypes/beta/annotations.json': {
            notes: [{ id: 'use-one-button', screen: 'home', target: 'cta', title: 'Beta: use one button' }],
          },
        },
        screens: {
          '../../prototypes/alpha/screens/10-home.tsx': { default: Home },
          '../../prototypes/beta/screens/10-home.tsx': { default: Home },
        },
      })
      function PickTab({ api }: PanelTabProps) {
        return (
          <div>
            <p>Open: {api.prototype.slug}</p>
            <p>Picked note: {api.selectedNoteId ?? 'none'}</p>
            <button type='button' onClick={() => api.selectNote('use-one-button')}>
              Pick it
            </button>
          </div>
        )
      }
      window.location.hash = '#/p/alpha/home'
      await renderWithDocPanel(
        <PrototypeLabApp prototypes={twins} tabs={[{ id: 'pick', label: 'Pick', component: PickTab }]} />
      )
      await userEvent.click(screen.getByRole('tab', { name: 'Pick' }))
      await userEvent.click(screen.getByRole('button', { name: 'Pick it' }))
      expect(screen.getByText('Picked note: use-one-button')).toBeInTheDocument()

      window.location.hash = '#/p/beta/home'
      fireEvent(window, new HashChangeEvent('hashchange'))

      expect(await screen.findByText('Open: beta')).toBeInTheDocument()
      expect(screen.getByText('Picked note: none')).toBeInTheDocument()
    })

    it('opens the comment form on the component the tab picked', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} tabs={[controlTab]} />)
      await userEvent.click(screen.getByRole('tab', { name: /Control/ }))

      await userEvent.click(screen.getByRole('button', { name: 'Pick the button' }))
      await userEvent.click(screen.getByRole('button', { name: 'Comment from the tab' }))

      expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByRole('textbox', { name: /Title/ })).toBeInTheDocument()
    })

    it('refuses file writes and uploads in a built copy, as the viewer does', async () => {
      vi.stubEnv('DEV', false)
      function WriterTab({ api }: PanelTabProps) {
        const [refusal, setRefusal] = useState('none')
        const note = { id: 'n9', screen: 'home', target: 'task-count', kind: 'question' as const, title: 'Hi' }
        return (
          <div>
            <p>Can edit: {String(api.canEdit)}</p>
            <p>Can upload: {String(api.canUploadShare)}</p>
            <p>Refusal: {refusal}</p>
            <button type='button' onClick={() => api.saveAnnotation(note).catch(error => setRefusal(error.message))}>
              Save a note
            </button>
            <button type='button' onClick={() => api.uploadShare().catch(error => setRefusal(error.message))}>
              Upload
            </button>
            <button
              type='button'
              onClick={() => {
                api.pickComponent('task-count')
                try {
                  api.composeComment()
                } catch (error) {
                  setRefusal((error as Error).message)
                }
              }}
            >
              Compose
            </button>
          </div>
        )
      }
      await renderWithDocPanel(
        <PrototypeLabApp
          prototypes={prototypes}
          share={{ upload: true }}
          tabs={[{ id: 'writer', label: 'Writer', component: WriterTab }]}
        />
      )
      await userEvent.click(screen.getByRole('tab', { name: 'Writer' }))
      expect(screen.getByText('Can edit: false')).toBeInTheDocument()
      expect(screen.getByText('Can upload: false')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Save a note' }))
      expect(await screen.findByText(/Refusal: .*Saving a comment needs the dev server/)).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Upload' }))
      expect(await screen.findByText(/Refusal: .*uploading a share needs the dev server/)).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Compose' }))
      expect(await screen.findByText(/Refusal: .*Writing a comment needs the dev server/)).toBeInTheDocument()
      expect(screen.queryByRole('textbox', { name: /Title/ })).not.toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalledWith(expect.stringContaining('annotations'), expect.anything())
    })

    it('falls back to the id when a label throws, and keeps the viewer up', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const fragile: CustomPanelTab = {
        id: 'fragile',
        label: api => {
          if (api.screenId === 'review') {
            throw new Error('Label exploded')
          }
          return 'Fragile'
        },
        component: () => null,
      }
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} tabs={[fragile]} />)
      expect(screen.getByRole('tab', { name: 'Fragile' })).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'Book a visit' }))

      expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'fragile' })).toBeInTheDocument()
    })

    it('keeps a tab that throws from taking the viewer down', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const Broken = () => {
        throw new Error('Tab exploded')
      }
      await renderWithDocPanel(
        <PrototypeLabApp prototypes={prototypes} tabs={[{ id: 'broken', label: 'Broken', component: Broken }]} />
      )

      await userEvent.click(screen.getByRole('tab', { name: 'Broken' }))

      expect(screen.getByText(/This tab failed to render/)).toBeInTheDocument()

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
    })

    it('lists a tab it leaves out in the Problems tab', async () => {
      await renderWithDocPanel(
        <PrototypeLabApp prototypes={prototypes} tabs={[{ id: 'notes', label: 'Mine', component: () => null }]} />
      )

      expect(screen.queryByRole('tab', { name: 'Mine' })).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('tab', { name: /Problems/ }))
      expect(screen.getByText(/takes a built-in tab's id/)).toBeInTheDocument()
    })
  })

  it('explains how to start when there are no prototypes', () => {
    render(<PrototypeLabApp prototypes={[]} />)

    expect(screen.getByRole('heading', { name: 'No prototypes yet' })).toBeInTheDocument()
  })

  describe('the canvas arrangement', () => {
    const arranged = buildPrototypes({
      docs: { '../../prototypes/booking/prototype.md': '---\ntitle: Booking\nentry: home\n---\n' },
      annotations: {},
      screens: {
        '../../prototypes/booking/screens/10-home.tsx': { default: HomeScreen },
        '../../prototypes/booking/screens/20-review.tsx': { default: ReviewScreen },
      },
      canvases: {
        '../../prototypes/booking/canvas.json': {
          version: 1,
          sections: [
            { screen: 'home', x: 0, y: 0 },
            { screen: 'gone', x: 10, y: 10 },
          ],
        },
      },
    })

    it('lists a section for a screen that is gone in Problems', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={arranged} />)

      await userEvent.click(screen.getByRole('tab', { name: /Problems/ }))

      expect(
        screen.getByText('canvas.json: section "gone" is for a screen that does not exist, so it was dropped.')
      ).toBeInTheDocument()
    })

    it('saves a moved section through the dev server, and the stale line goes with the old file', async () => {
      vi.stubGlobal('IntersectionObserver', undefined)
      const fetch = vi.fn((url: string, _init?: { body: string }) =>
        url.includes('__canvas')
          ? Promise.resolve({ ok: true, json: () => Promise.resolve({ saved: true }) })
          : Promise.reject(new Error('Storybook is not running'))
      )
      vi.stubGlobal('fetch', fetch)
      await renderWithDocPanel(<PrototypeLabApp prototypes={arranged} />)
      await userEvent.keyboard('v')

      const handle = await screen.findByRole('button', { name: 'Move the Review section' })
      fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 0, clientY: 0 })
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 30, clientY: 30 })
      fireEvent.pointerUp(window, { pointerId: 1 })

      await waitFor(() => expect(fetch).toHaveBeenCalledWith('/__canvas', expect.anything()))
      const body = JSON.parse(fetch.mock.calls.find(([url]) => url === '/__canvas')?.[1]?.body ?? '{}')
      expect(body.slug).toBe('booking')
      expect(body.canvas.sections.map((placed: { screen: string }) => placed.screen).sort()).toEqual(['home', 'review'])

      await userEvent.click(screen.getByRole('tab', { name: /Problems/ }))
      expect(await screen.findByText('Nothing to fix — the prototype loaded cleanly.')).toBeInTheDocument()
    })
  })

  describe('on a phone', () => {
    beforeEach(() => usePhoneWindow())

    const panel = (name: string) => screen.queryByRole('dialog', { name })

    it('opens a screen at the phone size, whatever the screen declares, with no switcher', () => {
      const { container } = render(<PrototypeLabApp prototypes={prototypes} />)

      const frame = container.querySelector<HTMLElement>('[data-viewport]')
      expect(frame).toHaveAttribute('data-viewport', 'mobile')
      expect(frame?.style.width).toBe('390px')
      expect(screen.getByText(/^390 × 844 · mobile default/)).toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: 'Desktop' })).not.toBeInTheDocument()
    })

    it('sets another size from Custom size, and names the phone size as the default', async () => {
      const { container } = render(<PrototypeLabApp prototypes={prototypes} />)

      await openCustomSize()
      const device = screen.getByRole('combobox', { name: 'Device' })
      expect(within(device).getByRole('option', { name: 'Mobile default' })).toBeInTheDocument()
      await userEvent.selectOptions(device, 'iPad Air')

      expect(container.querySelector('[data-viewport]')).toHaveAttribute('data-viewport', 'tablet')
    })

    it('opens on the screen, with both panels shut whatever a wide window left open', () => {
      localStorage.setItem('prototype-lab.panels', JSON.stringify({ screens: true, doc: true, tab: 'doc' }))

      render(<PrototypeLabApp prototypes={prototypes} />)

      expect(screen.getByRole('heading', { name: 'Good morning' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: 'Doc' })).not.toBeInTheDocument()
    })

    it('opens a panel over the whole viewer, and closes it from the panel', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.click(screen.getByRole('button', { name: 'Show the screens panel' }))

      const screens = screen.getByRole('dialog', { name: 'Screens and components' })
      expect(within(screens).getByRole('navigation', { name: 'Screens' })).toBeInTheDocument()
      // The header and the screen are under it, out of reach until it shuts.
      expect(screen.getByRole('banner', { hidden: true })).toHaveAttribute('inert')
      expect(screen.getByRole('main', { hidden: true })).toHaveAttribute('inert')

      await userEvent.click(within(screens).getByRole('button', { name: 'Close' }))

      expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
      expect(screen.getByRole('banner')).not.toHaveAttribute('inert')
    })

    it('shows one panel at a time', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.keyboard('[[')
      expect(panel('Screens and components')).toBeInTheDocument()

      await userEvent.keyboard(']')
      expect(screen.getByRole('dialog', { name: 'Docs and comments' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()

      await userEvent.keyboard('[[')
      expect(screen.getByRole('navigation', { name: 'Screens' })).toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: 'Doc' })).not.toBeInTheDocument()
    })

    it('shuts the screens panel as a screen is picked in it, so the screen shows', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(screen.getByRole('button', { name: 'Show the screens panel' }))

      await userEvent.click(
        within(screen.getByRole('navigation', { name: 'Screens' })).getByRole('button', { name: /Review/ })
      )

      expect(screen.getByRole('heading', { name: 'Review your visit' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Screens' })).not.toBeInTheDocument()
    })

    it('leaves the wide window’s remembered panels alone', async () => {
      localStorage.setItem('prototype-lab.panels', JSON.stringify({ screens: true, doc: true, tab: 'doc' }))
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.keyboard(']')
      await userEvent.keyboard(']')

      expect(JSON.parse(localStorage.getItem('prototype-lab.panels') ?? '{}')).toMatchObject({
        screens: true,
        doc: true,
      })
    })

    it('shows the comments without covering their pins with the list', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.keyboard('c')

      expect(screen.queryByRole('tab', { name: /Comments/ })).not.toBeInTheDocument()
      // The panel is turned to the list, for when it is opened.
      await userEvent.keyboard(']')
      expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
    })

    it('turns Inspect on without covering the screen there is an element to pick on', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await userEvent.click(screen.getByRole('button', { name: 'Inspect' }))

      expect(screen.queryByRole('tab', { name: 'Dev' })).not.toBeInTheDocument()
      await userEvent.keyboard(']')
      expect(screen.getByRole('tab', { name: 'Dev' })).toHaveAttribute('aria-selected', 'true')
    })

    it('opens the View menu as a sheet', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)

      await openView()

      expect(screen.getByRole('dialog', { name: 'View' })).toHaveClass('prototype-lab-sheet')
    })
  })

  describe('the Dev tab', () => {
    // Stamped the way the dev server stamps a screen today: file, line, column and tag.
    const Stamped = () => (
      <div>
        <h1 data-slot='card-title' data-proto-src='prototypes/kit/screens/10-start.tsx:7:9:CardTitle'>
          Start
        </h1>
      </div>
    )
    const kit = buildPrototypes({
      docs: { '../../prototypes/kit/prototype.md': '---\ntitle: Kit\n---\n' },
      annotations: {},
      screens: { '../../prototypes/kit/screens/10-start.tsx': { default: Stamped } },
    })

    it('shows how the component picked on the stage is built, and where it was written', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={kit} />)
      await userEvent.click(
        within(screen.getByRole('list', { name: 'Components' })).getByRole('button', { name: 'CardTitle' })
      )

      await userEvent.click(screen.getByRole('tab', { name: 'Dev' }))

      const panel = screen.getByRole('tabpanel')
      expect(within(panel).getByText('CardTitle')).toBeInTheDocument()
      expect(within(panel).getByText('screens/10-start.tsx:7')).toBeInTheDocument()
    })

    it('shows the component picked in a frame on the canvas', async () => {
      vi.stubGlobal('IntersectionObserver', undefined)
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.keyboard('v')
      await screen.findByRole('article', { name: 'Home' })

      await waitFor(() =>
        expect(
          within(screen.getByRole('list', { name: 'Components' })).getByRole('button', { name: 'CardTitle' })
        ).toBeInTheDocument()
      )
      await userEvent.click(
        within(screen.getByRole('list', { name: 'Components' })).getByRole('button', { name: 'CardTitle' })
      )
      await userEvent.click(screen.getByRole('tab', { name: 'Dev' }))

      expect(within(screen.getByRole('tabpanel')).getByText('CardTitle')).toBeInTheDocument()
    })

    it('opens the Dev tab when Inspect turns on, and closes it when Inspect turns off', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      const inspect = within(screen.getByRole('banner')).getByRole('button', { name: 'Inspect' })

      await userEvent.click(inspect)

      expect(screen.getByRole('tab', { name: 'Dev' })).toHaveAttribute('aria-selected', 'true')

      await userEvent.click(inspect)

      expect(screen.queryByRole('tab', { name: 'Dev' })).not.toBeInTheDocument()
    })

    it('leaves another tab open when Inspect turns off', async () => {
      render(<PrototypeLabApp prototypes={prototypes} />)
      const inspect = within(screen.getByRole('banner')).getByRole('button', { name: 'Inspect' })
      await userEvent.click(inspect)
      await userEvent.click(screen.getByRole('tab', { name: 'Doc' }))

      await userEvent.click(inspect)

      expect(screen.getByRole('tab', { name: 'Doc' })).toHaveAttribute('aria-selected', 'true')
    })

    it('keeps the Comments tab when Inspect turns on while a comment is being written', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(
        within(screen.getByRole('list', { name: 'Components' })).getByRole('button', { name: 'Badge #task-count' })
      )
      await userEvent.click(screen.getByRole('tab', { name: /Comments/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Comment on task-count' }))

      await userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Inspect' }))

      expect(screen.getByRole('tab', { name: /Comments/ })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByLabelText('Title')).toBeInTheDocument()
    })

    it('turns Inspect on from the Dev tab, the same as the I key', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(screen.getByRole('tab', { name: 'Dev' }))

      await userEvent.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Inspect' }))

      expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Inspect' })).toHaveAttribute(
        'data-variant',
        'light'
      )
      expect(within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Inspecting' })).toBeInTheDocument()
    })

    it('turns measuring on and off with M', async () => {
      await renderWithDocPanel(<PrototypeLabApp prototypes={prototypes} />)
      await userEvent.click(
        within(screen.getByRole('list', { name: 'Components' })).getByRole('button', { name: 'CardTitle' })
      )
      await userEvent.click(screen.getByRole('tab', { name: 'Dev' }))

      await userEvent.keyboard('m')

      expect(screen.getByRole('button', { name: 'Measure' })).toHaveAttribute('aria-pressed', 'true')
    })
  })
})
