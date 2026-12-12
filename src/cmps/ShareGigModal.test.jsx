import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ShareGigModal } from './ShareGigModal'

const gig = { id: 'g101', title: 'I will design a logo' }

function renderModal(onClose = vi.fn()) {
  render(<ShareGigModal gig={gig} onClose={onClose} />)
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Share This Gig' }) }
}

describe('ShareGigModal', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('links every network to the gig url in a new tab', () => {
    const { dialog } = renderModal()
    const gigUrl = encodeURIComponent(`${window.location.origin}/gig/g101`)

    expect(within(dialog).getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      `https://www.linkedin.com/sharing/share-offsite/?url=${gigUrl}`,
    )
    expect(within(dialog).getByRole('link', { name: 'X' })).toHaveAttribute(
      'href',
      `https://twitter.com/intent/tweet?url=${gigUrl}&text=${encodeURIComponent(gig.title)}`,
    )
    within(dialog)
      .getAllByRole('link')
      .forEach((link) => {
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      })
  })

  it('focuses the close button when it opens', () => {
    renderModal()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('copies the gig link', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    renderModal()

    await user.click(screen.getByRole('button', { name: 'Copy Link' }))

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/gig/g101`)
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it('closes on Escape, on the close button and on the backdrop', async () => {
    const user = userEvent.setup()
    const { onClose, dialog } = renderModal()

    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(dialog.parentElement)
    await user.click(within(dialog).getByRole('heading', { name: 'Share This Gig' }))

    expect(onClose).toHaveBeenCalledTimes(3)
  })
})
