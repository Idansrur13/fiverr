import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { CategoryShowcase } from './CategoryShowcase'
import { categoryService } from '../services/category.service'

function renderShowcase() {
  render(
    <MemoryRouter>
      <CategoryShowcase />
    </MemoryRouter>,
  )
}

function getGrid() {
  return within(screen.getByRole('tabpanel'))
}

describe('CategoryShowcase', () => {
  it('shows the subcategories of the selected category', () => {
    renderShowcase()

    expect(screen.getByRole('tab', { name: 'Graphics & Design' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    const names = getGrid()
      .getAllByRole('listitem')
      .map((item) => item.textContent)
    expect(names).toEqual(
      categoryService.getSubcategories('graphics-design').map(({ name }) => name),
    )
    expect(getGrid().getByRole('link', { name: 'Logo Design' })).toHaveAttribute(
      'href',
      '/explore?category=graphics-design',
    )
  })

  it('switches category from the tabs', async () => {
    const user = userEvent.setup()
    renderShowcase()

    await user.click(screen.getByRole('tab', { name: 'Programming & Tech' }))
    expect(screen.getByRole('tab', { name: 'Programming & Tech' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(getGrid().getByRole('link', { name: 'Website Development' })).toBeInTheDocument()
    expect(getGrid().queryByRole('link', { name: 'Logo Design' })).not.toBeInTheDocument()

    // The keyboard moves between the tabs too
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Digital Marketing' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Digital Marketing' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.keyboard('{Home}')
    expect(screen.getByRole('tab', { name: 'Graphics & Design' })).toHaveFocus()
  })

  it('links Explore category to the selected category', async () => {
    const user = userEvent.setup()
    renderShowcase()

    await user.click(screen.getByRole('tab', { name: 'Music & Audio' }))
    expect(screen.getByRole('link', { name: 'Explore category' })).toHaveAttribute(
      'href',
      '/explore?category=music-audio',
    )
  })

  it('has 8 to 12 subcategories with an image for every category', () => {
    categoryService.getCategories().forEach(({ slug }) => {
      const subcategories = categoryService.getSubcategories(slug)
      expect(subcategories.length, slug).toBeGreaterThanOrEqual(8)
      expect(subcategories.length, slug).toBeLessThanOrEqual(12)
      subcategories.forEach(({ imgUrl }) => expect(imgUrl).toMatch(/^https:\/\//))
    })
  })
})
