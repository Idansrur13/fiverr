import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { orderService } from '../services/order.service'
import { uploadService } from '../services/upload.service'
import { OrderRequirementsPage } from './OrderRequirementsPage'

function renderRequirements() {
  return render(
    <MemoryRouter initialEntries={['/orders/order-123/requirements']}>
      <Routes>
        <Route path="/orders/:orderId/requirements" element={<OrderRequirementsPage />} />
        <Route path="/orders/:orderId" element={<h1>Order page</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OrderRequirementsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(orderService, 'sendRequirements').mockResolvedValue({})
    vi.spyOn(uploadService, 'uploadFile').mockResolvedValue('https://files.test/reference.pdf')
  })

  it('sends the requirements and goes to the order', async () => {
    const user = userEvent.setup()
    renderRequirements()

    const text = 'Please use the attached reference and create a clean logo.'
    const file = new File(['reference'], 'reference.txt', { type: 'text/plain' })
    await user.upload(screen.getByLabelText('Attachments (optional)'), file)
    await screen.findByRole('link', { name: 'reference.txt' })
    await user.type(screen.getByLabelText('Order details'), text)
    await user.click(screen.getByRole('button', { name: 'Send requirements' }))

    expect(await screen.findByRole('heading', { name: 'Order page' })).toBeInTheDocument()
    expect(uploadService.uploadFile).toHaveBeenCalledWith(file, 'deliveries')
    expect(orderService.sendRequirements).toHaveBeenCalledWith('order-123', {
      text,
      files: ['https://files.test/reference.pdf'],
    })
  })

  it('requires at least 10 characters', async () => {
    const user = userEvent.setup()
    renderRequirements()

    await user.type(screen.getByLabelText('Order details'), 'Too short')
    await user.click(screen.getByRole('button', { name: 'Send requirements' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('at least 10 characters')
    expect(orderService.sendRequirements).not.toHaveBeenCalled()
  })
})
