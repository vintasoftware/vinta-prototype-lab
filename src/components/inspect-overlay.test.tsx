import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { InspectOverlay } from './inspect-overlay'

const rect = { top: 10, left: 10, width: 50, height: 20 }

describe('InspectOverlay', () => {
  it('offers a comment beside the link on the picked element', async () => {
    const onComment = vi.fn()
    render(<InspectOverlay selected={rect} label='Badge' onComment={onComment} />)

    await userEvent.click(screen.getByRole('button', { name: 'Comment on Badge' }))

    expect(onComment).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Copy a link to Badge' })).toBeInTheDocument()
  })

  it('offers none where comments cannot be written', () => {
    render(<InspectOverlay selected={rect} label='Badge' />)

    expect(screen.queryByRole('button', { name: 'Comment on Badge' })).not.toBeInTheDocument()
  })
})
