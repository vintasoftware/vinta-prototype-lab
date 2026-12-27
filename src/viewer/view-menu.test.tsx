import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ViewToggles } from '../hooks/use-view-toggles'
import { ViewMenu } from './view-menu'

async function openMenu(on: Partial<ViewToggles> = {}, noteCount = 0) {
  const onToggle = vi.fn()
  const toggles = {
    notes: false,
    hotspots: false,
    inspect: false,
    canvas: false,
    arrows: true,
    screens: true,
    doc: true,
  }
  render(<ViewMenu toggles={{ ...toggles, ...on }} onToggle={onToggle} noteCount={noteCount} />)
  await userEvent.click(screen.getByRole('button', { name: 'View' }))
  return onToggle
}

describe('ViewMenu', () => {
  it('shows what is on, on the items and on its own button', async () => {
    await openMenu({ notes: true }, 3)

    expect(screen.getByRole('button', { name: 'Comments' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Comments' })).toHaveTextContent('3')
    expect(screen.getByRole('button', { name: 'Hotspots' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'View' })).toHaveAttribute('data-variant', 'light')
  })

  it('stays open for Comments and Hotspots, and closes for Canvas', async () => {
    const onToggle = await openMenu()

    await userEvent.click(screen.getByRole('button', { name: 'Comments' }))
    await userEvent.click(screen.getByRole('button', { name: 'Hotspots' }))
    await userEvent.click(screen.getByRole('button', { name: 'Canvas' }))

    expect(onToggle.mock.calls).toEqual([['notes'], ['hotspots'], ['canvas']])
    expect(screen.queryByRole('button', { name: 'Canvas' })).not.toBeInTheDocument()
  })

  it('explains hotspots without switching them on, and keeps the menu open', async () => {
    const onToggle = await openMenu()

    await userEvent.click(screen.getByRole('button', { name: 'What are hotspots?' }))

    expect(screen.getByText(/Invisible click areas/)).toBeInTheDocument()
    expect(onToggle).not.toHaveBeenCalled()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText(/Invisible click areas/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hotspots' })).toBeInTheDocument()
  })
})
