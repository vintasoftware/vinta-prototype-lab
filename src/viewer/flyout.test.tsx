import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { usePhoneWindow } from '../../test/phone-window'
import { Flyout, FlyoutContent, FlyoutTrigger } from './flyout'

function Menu() {
  return (
    <Flyout>
      <FlyoutTrigger>Sizes</FlyoutTrigger>
      <FlyoutContent title='Pick a size'>
        <p>Small or large</p>
      </FlyoutContent>
    </Flyout>
  )
}

describe('Flyout', () => {
  it('is a popover in a wide window, named by its title', async () => {
    render(<Menu />)
    await userEvent.click(screen.getByRole('button', { name: 'Sizes' }))

    expect(screen.getByRole('dialog', { name: 'Pick a size' })).toHaveAttribute('data-slot', 'popover-content')
    expect(screen.queryByRole('heading', { name: 'Pick a size' })).not.toBeInTheDocument()
  })

  it('is a sheet on a phone, under its title, with a button that closes it', async () => {
    usePhoneWindow()
    render(<Menu />)
    await userEvent.click(screen.getByRole('button', { name: 'Sizes' }))

    const sheet = screen.getByRole('dialog', { name: 'Pick a size' })
    expect(sheet).toHaveClass('prototype-lab-sheet')
    expect(screen.getByRole('heading', { name: 'Pick a size' })).toBeInTheDocument()
    expect(screen.getByText('Small or large')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByText('Small or large')).not.toBeInTheDocument()
  })

  it('closes a sheet with Escape', async () => {
    usePhoneWindow()
    render(<Menu />)
    await userEvent.click(screen.getByRole('button', { name: 'Sizes' }))

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText('Small or large')).not.toBeInTheDocument()
  })
})
