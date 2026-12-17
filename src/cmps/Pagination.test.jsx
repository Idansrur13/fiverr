import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pagination } from './Pagination'

function renderPagination(page, pageCount) {
  const onChangePage = vi.fn()
  render(<Pagination page={page} pageCount={pageCount} onChangePage={onChangePage} />)
  return onChangePage
}

describe('Pagination', () => {
  it('renders a button for each page', async () => {
    const user = userEvent.setup()
    const onChangePage = renderPagination(2, 3)

    ;['1', '2', '3'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: '1' })).not.toHaveAttribute('aria-current')

    await user.click(screen.getByRole('button', { name: '3' }))
    expect(onChangePage).toHaveBeenCalledWith(3)
  })

  it('marks the current page', () => {
    renderPagination(2, 3)
    const current = screen.getByRole('button', { name: '2' })

    expect(current).toHaveAttribute('aria-current', 'page')
    expect(current).toHaveClass('current')
    ;['1', '3'].forEach((name) => {
      expect(screen.getByRole('button', { name })).not.toHaveClass('current')
    })
  })

  it('moves to the next and previous page', async () => {
    const user = userEvent.setup()
    const onChangePage = renderPagination(2, 3)

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onChangePage).toHaveBeenLastCalledWith(3)

    await user.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(onChangePage).toHaveBeenLastCalledWith(1)
  })

  it('disables Previous on the first page and Next on the last page', () => {
    renderPagination(1, 2)
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled()
  })

  it('shows only the pages near the current one when compact', () => {
    render(<Pagination page={50} pageCount={118} onChangePage={vi.fn()} isCompact />)

    const pages = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(pages).toEqual(['1', '…49', '50', '51', '…118'])
  })

  it('is hidden when there is one page', () => {
    const { container } = render(<Pagination page={1} pageCount={1} onChangePage={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })
})
