import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReportGigModal } from './ReportGigModal'
import { reportService } from '../services/report.service'

const gig = { id: 'g101', title: 'I will design a logo' }
const userId = 'auth-1'

function renderModal(onClose = vi.fn()) {
  render(<ReportGigModal gig={gig} userId={userId} onClose={onClose} />)
  return { onClose }
}

describe('ReportGigModal', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('sends a report once a reason is chosen', async () => {
    const user = userEvent.setup()
    renderModal()

    const submitBtn = await screen.findByRole('button', { name: 'Send report' })
    expect(submitBtn).toBeDisabled()

    await user.click(screen.getByRole('radio', { name: 'Spam or scam' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Tell us more (optional)' }),
      ' Fake reviews ',
    )
    expect(submitBtn).toBeEnabled()
    await user.click(submitBtn)

    expect(
      await screen.findByRole('dialog', { name: 'Thanks for letting us know' }),
    ).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('gig_reports'))).toEqual([
      expect.objectContaining({
        gigId: gig.id,
        userId,
        reason: 'Spam or scam',
        details: 'Fake reviews',
      }),
    ])
  })

  it('tells the user when the gig was already reported', async () => {
    await reportService.add({ gigId: gig.id, userId, reason: 'Inappropriate Gig' })
    const user = userEvent.setup()
    const { onClose } = renderModal()

    expect(
      await screen.findByRole('dialog', { name: 'You already reported this Gig' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes from the cancel button', async () => {
    const user = userEvent.setup()
    const { onClose } = renderModal()

    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('gig_reports')).toBeNull()
  })
})
