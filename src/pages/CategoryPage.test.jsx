import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { CategoryPage } from './CategoryPage'
import { store } from '../store/store'
import { categoryService } from '../services/category.service'
import { httpService } from '../services/http.service'
import demoGigs from '../data/gigs.json'

const CATEGORY = categoryService.getCategory('graphics-design')
const categoryGigs = demoGigs.filter((gig) => gig.category === CATEGORY.slug)

function ExploreStub() {
  return <h1>Explore page {useLocation().search}</h1>
}

function renderPage(slug = CATEGORY.slug) {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/categories/${slug}`]}>
        <Routes>
          <Route path="/categories/:slug" element={<CategoryPage />} />
          <Route path="/explore" element={<ExploreStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('CategoryPage', () => {
  beforeEach(() => {
    // GET /api/gigs, answered with the category's demo gigs
    vi.spyOn(httpService, 'get').mockResolvedValue({
      gigs: categoryGigs,
      total: categoryGigs.length,
      page: 1,
      pageCount: 1,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the category name and tagline', async () => {
    renderPage()

    expect(screen.getByRole('heading', { level: 1, name: CATEGORY.name })).toBeInTheDocument()
    expect(screen.getByText(CATEGORY.tagline)).toBeInTheDocument()
    // The breadcrumb, and the tab's title
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(document.title).toBe(CATEGORY.name)
    await screen.findAllByRole('article')
  })

  it('links a popular search to explore with the category and the search', async () => {
    const user = userEvent.setup()
    renderPage()
    const popular = screen.getByRole('region', { name: `Most popular in ${CATEGORY.name}` })
    const [firstSearch] = CATEGORY.popularSearches

    expect(within(popular).getAllByRole('link')).toHaveLength(CATEGORY.popularSearches.length)
    await user.click(within(popular).getByRole('link', { name: firstSearch }))

    expect(
      screen.getByRole('heading', {
        name: `Explore page ?${new URLSearchParams({ txt: firstSearch, category: CATEGORY.slug })}`,
      }),
    ).toBeInTheDocument()
  })

  it('loads the best selling gigs of the category', async () => {
    renderPage()

    expect(await screen.findAllByRole('article')).toHaveLength(Math.min(categoryGigs.length, 8))
    expect(httpService.get).toHaveBeenCalledWith('gigs', {
      category: CATEGORY.slug,
      sortBy: 'best-selling',
    })
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      `/explore?category=${CATEGORY.slug}`,
    )
  })

  it('shows the not found page for an unknown category', () => {
    renderPage('no-such-category')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(httpService.get).not.toHaveBeenCalled()
  })

  it('gives every popular search at least one demo gig in its category', () => {
    categoryService.getCategories().forEach(({ slug, popularSearches }) => {
      popularSearches.forEach((search) => {
        const matches = demoGigs.filter(
          (gig) => gig.category === slug && gig.title.toLowerCase().includes(search),
        )
        expect(matches.length, `${slug}: "${search}"`).toBeGreaterThan(0)
      })
    })
  })
})
