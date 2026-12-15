import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeliveryForm } from './DeliveryForm'
import { uploadService } from '../services/upload.service'

vi.mock('../services/upload.service', () => ({
  uploadService: { uploadDeliveryFile: vi.fn() },
}))

describe('DeliveryForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    uploadService.uploadDeliveryFile.mockResolvedValue('https://files.test/delivery.png')
  })

  it('uploads files and sends the delivery', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<DeliveryForm onSubmit={onSubmit} />)

    await user.type(
      screen.getByLabelText('Message'),
      'The finished design and source files are ready.',
    )
    const file = new File(['image'], 'delivery.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText(/Files/), file)
    await user.click(screen.getByRole('button', { name: 'Submit delivery' }))

    await waitFor(() => {
      expect(uploadService.uploadDeliveryFile).toHaveBeenCalledWith(file)
      expect(onSubmit).toHaveBeenCalledWith({
        message: 'The finished design and source files are ready.',
        files: ['https://files.test/delivery.png'],
      })
    })
  })

  it('requires a message', async () => {
    const onSubmit = vi.fn()
    render(<DeliveryForm onSubmit={onSubmit} />)

    fireEvent.submit(screen.getByRole('button', { name: 'Submit delivery' }).closest('form'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your delivery message must be between 10 and 2000 characters.',
    )
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
