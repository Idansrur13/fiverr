import { describe, it, expect, beforeEach, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useParams } from 'react-router-dom'
import { Provider } from 'react-redux'
import { CategoryBar } from './CategoryBar'
import { store } from '../store/store'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'

const CATEGORY_NAMES = [
  'Graphics & Design',
  'Programming & Tech',
  'Digital Marketing',
  'Video & Animation',
  'Writing & Translation',
  'Music & Audio',
  'Business',
  'AI Services',
]

function CategoryStub() {
  return <h1>Category page {useParams().slug}</h1>
}

function ExploreStub() {
  return <h1>Explore page {useLocation().search}</h1>
}

function renderCategoryBar(path = '/') {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <CategoryBar />
        <Routes>
          <Route path="/" element={<h1>Home page</h1>} />
          <Route path="/explore" element={<ExploreStub />} />
          <Route path="/categories/:slug" element={<CategoryStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('CategoryBar', () => {
  beforeEach(() => {
    setFilterBy(gigService.getDefaultFilter())
  })

  it('renders all categories', () => {
    renderCategoryBar()
    CATEGORY_NAMES.forEach((name) => {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    })
  })

  it('links a category to its category page', async () => {
    const user = userEvent.setup()
    renderCategoryBar()

    await user.click(screen.getByRole('button', { name: 'Programming & Tech' }))

    expect(
      screen.getByRole('heading', { name: 'Category page programming-tech' }),
    ).toBeInTheDocument()
  })

  it('marks the selected category as active', () => {
    setFilterBy({ category: 'music-audio' })
    renderCategoryBar('/explore')

    expect(screen.getByRole('button', { name: 'Music & Audio' })).toHaveClass('active')
    expect(screen.getByRole('button', { name: 'Business' })).not.toHaveClass('active')
  })

  it('shows scroll arrows only while more categories are hidden on that side', () => {
    renderCategoryBar()
    const list = screen.getByRole('list')
    Object.defineProperty(list, 'scrollWidth', { configurable: true, value: 1300 })
    Object.defineProperty(list, 'clientWidth', { configurable: true, value: 1000 })
    list.scrollBy = vi.fn()

    expect(screen.queryByRole('button', { name: /Scroll categories/ })).toBeNull()

    fireEvent(window, new Event('resize'))
    const nextArrow = screen.getByRole('button', { name: 'Scroll categories right' })
    expect(screen.queryByRole('button', { name: 'Scroll categories left' })).toBeNull()

    fireEvent.click(nextArrow)
    expect(list.scrollBy).toHaveBeenCalledWith({ left: 800, behavior: 'smooth' })

    list.scrollLeft = 300
    fireEvent.scroll(list)
    expect(screen.getByRole('button', { name: 'Scroll categories left' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Scroll categories right' })).toBeNull()
  })
})
