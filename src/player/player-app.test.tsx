import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { buildPrototypes } from '../lib/discovery'
import { PlayerApp } from './player-app'
import { playerText } from './player-text'
import { buildTours } from './tours'

const prototypes = buildPrototypes({
  docs: { '../../prototypes/booking/prototype.md': '---\ntitle: Booking\nentry: home\n---\n' },
  annotations: {},
  screens: { '../../prototypes/booking/screens/10-home.tsx': { default: () => <h1>Good morning</h1> } },
})

const { tours } = buildTours({
  '../../prototypes/booking/tours/book.json': {
    id: 'book',
    title: 'Book a visit',
    summary: 'From the home screen.',
    steps: [{ screen: 'home', title: 'Home', caption: 'Where it starts.' }],
  },
})

function renderAt(address: string) {
  window.history.replaceState(null, '', address)
  render(<PlayerApp prototypes={prototypes} tours={tours} text={playerText()} />)
}

const logo = () => screen.queryByRole('img', { name: 'Vinta' })

describe('PlayerApp', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('shows the logo on the tours home and in a tour', async () => {
    renderAt('/')
    expect(logo()).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Book a visit/ }))
    expect(screen.getByRole('button', { name: 'Tours home' })).toBeInTheDocument()
    expect(logo()).toBeInTheDocument()
  })

  it('hides it in both with ?embed, which stays in the address', async () => {
    renderAt('/?embed')
    expect(screen.getByRole('button', { name: /Book a visit/ })).toBeInTheDocument()
    expect(logo()).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Book a visit/ }))
    expect(screen.getByRole('button', { name: 'Tours home' })).toBeInTheDocument()
    expect(logo()).not.toBeInTheDocument()
    expect(window.location.search).toBe('?embed')
  })
})
