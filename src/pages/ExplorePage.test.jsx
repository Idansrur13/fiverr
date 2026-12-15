import { StrictMode } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { Provider } from 'react-redux'
import { ExplorePage } from './ExplorePage'
import { AppHeader } from '../cmps/AppHeader'
import { useFilterSearchParams } from '../customHooks/useFilterSearchParams'
import { store } from '../store/store'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'
import { categoryService } from '../services/category.service'
import { httpService } from '../services/http.service'
import demoGigs from '../data/gigs.json'

const PAGE_SIZE = 12

// GET /api/gigs and GET /api/gigs/price-ranges, answered from the demo data the way the
// server does it (the server's own filter, sort and paging are tested in tests/api).
// Each test can replace it with its own answers.
async function fakeGigsApi(endpoint, params = {}) {
  if (endpoint === 'gigs/price-ranges') {
    const gigs = await gigService.query(params)
    const prices = [...new Set(gigs.map((gig) => Math.round(gig.price)))].sort((a, b) => a - b)
    if (prices.length < 3) return null
    const thirdIdx = Math.floor(prices.length / 3)
    return { lowMax: prices[thirdIdx], highMin: prices[thirdIdx * 2] }
  }
  if (endpoint === 'gigs/filter-options') {
    return {
      languages: [{ value: 'English', count: 10 }],
      countries: [{ value: 'Israel', count: 4 }],
    }
  }
  if (endpoint !== 'gigs') throw new Error(`Unexpected GET ${endpoint}`)

  const sorters = {
    newest: (a, b) => b.createdAt - a.createdAt,
    'best-selling': (a, b) => b.reviews.length - a.reviews.length || b.createdAt - a.createdAt,
  }
  const gigs = [...(await gigService.query(params))].sort(sorters[params.sortBy] ?? (() => 0))
  const total = gigs.length
  const pageCount = Math.ceil(total / PAGE_SIZE)
  const page = Math.min(Math.max(+params.page || 1, 1), Math.max(pageCount, 1))
  const start = (page - 1) * PAGE_SIZE
  return { gigs: gigs.slice(start, start + PAGE_SIZE), total, page, pageCount }
}

function mockGigsApi(fakeGet = fakeGigsApi) {
  return vi.spyOn(httpService, 'get').mockImplementation(fakeGet)
}

// A promise the test resolves or rejects when it wants
function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

// Changes that the "Change filter" button sends through the hook, set per test
let filterChanges = {}

function FilterControls() {
  const [, setFilterParams] = useFilterSearchParams()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="url search">{useLocation().search}</output>
      <button type="button" onClick={() => setFilterParams(filterChanges)}>
        Change filter
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Back
      </button>
    </>
  )
}

// StrictMode runs effects twice, like `npm run dev`, so these tests catch the same bugs
function renderPage(url = '/explore', { withHeader = false } = {}) {
  render(
    <StrictMode>
      <Provider store={store}>
        <MemoryRouter initialEntries={[url]}>
          {withHeader && <AppHeader />}
          <Routes>
            <Route
              path="/explore"
              element={
                <>
                  <ExplorePage />
                  <FilterControls />
                </>
              }
            />
            <Route path="/gig/:gigId" element={<h1>Gig page</h1>} />
          </Routes>
        </MemoryRouter>
      </Provider>
    </StrictMode>,
  )
}

function getUrlSearch() {
  return screen.getByRole('status', { name: 'url search' }).textContent
}

function getFilterBy() {
  return store.getState().gigModule.filterBy
}

describe('ExplorePage', () => {
  beforeEach(() => {
    localStorage.clear()
    setFilterBy(gigService.getDefaultFilter())
    filterChanges = {}
    mockGigsApi()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('adds a shadow to the filter row once it sticks under the header', async () => {
    // jsdom has no IntersectionObserver, so the test plays the browser's part
    const observers = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          this.callback = callback
          observers.push(this)
        }
        observe() {}
        disconnect() {}
      },
    )
    renderPage()
    await screen.findAllByRole('article')
    const filterRow = document.querySelector('.explore-page-filters')
    const report = (isIntersecting) => act(() => observers.at(-1).callback([{ isIntersecting }]))

    expect(filterRow).not.toHaveClass('stuck')
    // The marker above the row went under the header: the row is stuck
    report(false)
    expect(filterRow).toHaveClass('stuck')
    report(true)
    expect(filterRow).not.toHaveClass('stuck')
  })

  it('loads and shows the first page of gigs from the store', async () => {
    renderPage()

    expect(await screen.findAllByRole('article')).toHaveLength(PAGE_SIZE)
    expect(store.getState().gigModule.gigs).toHaveLength(PAGE_SIZE)
    expect(store.getState().gigModule.pageInfo).toEqual({
      total: demoGigs.length,
      page: 1,
      pageCount: Math.ceil(demoGigs.length / PAGE_SIZE),
    })
  })

  it('shows the number of results', async () => {
    renderPage()

    expect(await screen.findByText(`${demoGigs.length} services available`)).toBeInTheDocument()
  })

  it('shows the search text in the title when filtering by txt', async () => {
    renderPage('/explore?txt=logo')

    const title = screen.getByRole('heading', { level: 1, name: 'Results for logo' })
    expect(title).toHaveClass('page-title', 'explore-page-search-title')
    // Like fiverr.com: only the search word is bold, and there are no quotes
    expect(title.querySelector('b')).toHaveTextContent(/^logo$/)
    const logoGigs = demoGigs.filter((gig) => gig.title.toLowerCase().includes('logo'))
    expect(await screen.findAllByRole('article')).toHaveLength(logoGigs.length)
  })

  it('shows only gigs of the selected category', async () => {
    renderPage('/explore?category=music-audio')

    const title = screen.getByRole('heading', { level: 1, name: 'Music & Audio' })
    // A category title is the bold one; only a search title is lighter (fiverr.com)
    expect(title).toHaveClass('page-title')
    expect(title).not.toHaveClass('explore-page-search-title')
    const musicGigs = demoGigs.filter((gig) => gig.category === 'music-audio')
    const previews = await screen.findAllByRole('article')
    expect(previews).toHaveLength(musicGigs.length)
    musicGigs.forEach((gig) => {
      expect(screen.getByRole('heading', { name: gig.title })).toBeInTheDocument()
    })
  })

  it('shows the breadcrumb with the category', async () => {
    renderPage('/explore?category=digital-marketing')

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(within(breadcrumb).getByRole('link', { name: 'Digital Marketing' })).toHaveAttribute(
      'href',
      '/categories/digital-marketing',
    )
    await screen.findAllByRole('article')
  })

  it('shows no breadcrumb for a search without a category', async () => {
    renderPage('/explore?txt=logo')

    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument()
    await screen.findAllByRole('article')
  })

  it('shows the category description under the title', async () => {
    renderPage('/explore?category=digital-marketing')

    const title = screen.getByRole('heading', { level: 1, name: 'Digital Marketing' })
    const description = screen.getByText(categoryService.getCategory('digital-marketing').tagline)
    expect(description).toHaveClass('explore-page-description')
    // Right under the title
    expect(title.nextElementSibling).toBe(description)
    await screen.findAllByRole('article')
  })

  it('reads the filter from the url on load', async () => {
    renderPage('/explore?txt=logo&category=graphics-design&minPrice=10')

    expect(getFilterBy()).toMatchObject({
      txt: 'logo',
      category: 'graphics-design',
      minPrice: '10',
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Results for logo' })).toBeInTheDocument()
    const expectedGigs = demoGigs.filter(
      (gig) =>
        gig.title.toLowerCase().includes('logo') &&
        gig.category === 'graphics-design' &&
        gig.price >= 10,
    )
    expect(await screen.findAllByRole('article')).toHaveLength(expectedGigs.length)
  })

  it('writes the filter to the url when it changes', async () => {
    const user = userEvent.setup()
    renderPage()

    filterChanges = { category: 'music-audio', maxPrice: '100' }
    await user.click(screen.getByRole('button', { name: 'Change filter' }))

    expect(getUrlSearch()).toBe('?category=music-audio&maxPrice=100')
    expect(screen.getByRole('heading', { level: 1, name: 'Music & Audio' })).toBeInTheDocument()
  })

  it('does not add empty values to the url', async () => {
    const user = userEvent.setup()
    renderPage('/explore?category=music-audio')

    filterChanges = { txt: '  logo  ', category: '', minPrice: '', daysToMake: '' }
    await user.click(screen.getByRole('button', { name: 'Change filter' }))

    expect(getUrlSearch()).toBe('?txt=logo')
  })

  it('restores the previous filter on Back', async () => {
    const user = userEvent.setup()
    renderPage('/explore?category=music-audio')

    filterChanges = { category: 'graphics-design' }
    await user.click(screen.getByRole('button', { name: 'Change filter' }))
    expect(getUrlSearch()).toBe('?category=graphics-design')

    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(getUrlSearch()).toBe('?category=music-audio')
    expect(getFilterBy().category).toBe('music-audio')
    expect(screen.getByRole('heading', { level: 1, name: 'Music & Audio' })).toBeInTheDocument()
  })

  it('queries only with the filter from the url, never with an empty filter first', async () => {
    const querySpy = vi.spyOn(gigService, 'queryPage')
    renderPage('/explore?category=music-audio')

    await screen.findAllByRole('article')

    expect(querySpy).toHaveBeenCalled()
    querySpy.mock.calls.forEach(([filterBy]) => {
      expect(filterBy.category).toBe('music-audio')
    })
  })

  it('applies the budget panel to the url and the results', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByRole('article')

    // The ranges come from the demo prices; Value ends a cent below Mid-range
    const { lowMax } = await gigService.getPriceRanges()
    await user.click(screen.getByRole('button', { name: 'Budget' }))
    await user.click(screen.getByRole('radio', { name: `Value Under $${lowMax}` }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(getUrlSearch()).toBe(`?maxPrice=${(lowMax * 100 - 1) / 100}`)
    const expectedGigs = demoGigs.filter((gig) => gig.price < lowMax)
    expect(await screen.findByText(`${expectedGigs.length} services available`)).toBeInTheDocument()
  })

  it('keeps the filter of a header search from another page (in StrictMode)', async () => {
    const user = userEvent.setup()
    // Start on a gig page, so Explore mounts fresh after the search, like in Idan's report
    renderPage('/gig/g101', { withHeader: true })

    await user.type(screen.getByRole('combobox'), 'logo{Enter}')

    expect(getUrlSearch()).toBe('?txt=logo')
    expect(screen.getByRole('heading', { level: 1, name: 'Results for logo' })).toBeInTheDocument()
    const logoGigs = demoGigs.filter((gig) => gig.title.toLowerCase().includes('logo'))
    expect(await screen.findAllByRole('article')).toHaveLength(logoGigs.length)
  })

  it('opens sorted and on the page from the url', async () => {
    renderPage('/explore?sortBy=newest&page=2')

    const newestGigs = [...demoGigs].sort((a, b) => b.createdAt - a.createdAt)
    const previews = await screen.findAllByRole('article')
    expect(previews).toHaveLength(Math.min(PAGE_SIZE, demoGigs.length - PAGE_SIZE))
    newestGigs.slice(PAGE_SIZE, PAGE_SIZE * 2).forEach((gig, idx) => {
      expect(previews[idx]).toHaveTextContent(gig.title)
    })
    expect(screen.getByRole('button', { name: 'Newest arrivals' })).toHaveAttribute(
      'aria-haspopup',
      'listbox',
    )
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page')
    // The count is the total, not only this page
    expect(screen.getByText(`${demoGigs.length} services available`)).toBeInTheDocument()
  })

  it('does not recompute the budget ranges on a page or sort change', async () => {
    const user = userEvent.setup()
    const getPriceRanges = vi.spyOn(gigService, 'getPriceRanges')
    renderPage('/explore?sortBy=newest')
    await screen.findAllByRole('article')
    const callsAfterLoad = getPriceRanges.mock.calls.length

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await user.click(screen.getByRole('button', { name: 'Newest arrivals' }))
    await user.click(screen.getByRole('option', { name: 'Best selling' }))
    await screen.findAllByRole('article')

    expect(getPriceRanges).toHaveBeenCalledTimes(callsAfterLoad)
  })

  it('reads the seller details filter from the url', async () => {
    const getSpy = mockGigsApi()
    renderPage('/explore?level=TOP_RATED,LEVEL_2&language=English')
    await screen.findAllByRole('article')

    expect(getFilterBy()).toMatchObject({ level: 'TOP_RATED,LEVEL_2', language: 'English' })
    // The panel's button shows how many choices are on
    expect(screen.getByRole('button', { name: 'Seller details (3)' })).toBeInTheDocument()
    expect(getSpy).toHaveBeenCalledWith('gigs', {
      level: 'TOP_RATED,LEVEL_2',
      language: 'English',
    })
  })

  it('shows skeleton cards while loading', async () => {
    const response = deferred()
    mockGigsApi((endpoint, params) =>
      endpoint === 'gigs' ? response.promise : fakeGigsApi(endpoint, params),
    )
    renderPage()

    expect(screen.getByRole('list', { name: 'Loading services' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(screen.queryByRole('article')).not.toBeInTheDocument()

    await act(async () => response.resolve(await fakeGigsApi('gigs', {})))
    expect(await screen.findAllByRole('article')).toHaveLength(PAGE_SIZE)
    expect(screen.queryByRole('list', { name: 'Loading services' })).not.toBeInTheDocument()
  })

  it('shows an error with Try again when loading fails', async () => {
    const user = userEvent.setup()
    let fails = true
    mockGigsApi((endpoint, params) =>
      endpoint === 'gigs' && fails
        ? Promise.reject(new Error('Network Error'))
        : fakeGigsApi(endpoint, params),
    )
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load services")
    expect(screen.queryByRole('article')).not.toBeInTheDocument()

    fails = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findAllByRole('article')).toHaveLength(PAGE_SIZE)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the empty state when there are no results', async () => {
    const user = userEvent.setup()
    renderPage('/explore?txt=nothing&category=music-audio&maxPrice=5')

    expect(
      await screen.findByRole('heading', { name: 'No services found for your search' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()

    // Clear filters keeps the search text and drops every filter
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(getUrlSearch()).toBe('?txt=nothing')
  })

  it('ignores a response that arrives after a newer one', async () => {
    const user = userEvent.setup()
    const slowFirst = deferred()
    let calls = 0
    mockGigsApi((endpoint, params) => {
      if (endpoint !== 'gigs') return fakeGigsApi(endpoint, params)
      calls += 1
      // The first page (all gigs) answers last
      return calls <= 2 ? slowFirst.promise : fakeGigsApi(endpoint, params)
    })
    renderPage()

    filterChanges = { category: 'music-audio' }
    await user.click(screen.getByRole('button', { name: 'Change filter' }))
    const musicGigs = demoGigs.filter((gig) => gig.category === 'music-audio')
    expect(await screen.findAllByRole('article')).toHaveLength(musicGigs.length)

    // The old answer (every gig) arrives now, and must not replace the music gigs
    await act(async () => slowFirst.resolve(await fakeGigsApi('gigs', {})))
    expect(screen.getAllByRole('article')).toHaveLength(musicGigs.length)
    expect(store.getState().gigModule.pageInfo.total).toBe(musicGigs.length)
  })

  it('moves to another page from the pagination, without page 1 in the url', async () => {
    const user = userEvent.setup()
    renderPage('/explore?sortBy=newest')
    await screen.findAllByRole('article')

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(getUrlSearch()).toBe('?sortBy=newest&page=2')

    await user.click(screen.getByRole('button', { name: '1' }))
    expect(getUrlSearch()).toBe('?sortBy=newest')
  })

  it('resets to page 1 when the filter changes', async () => {
    const user = userEvent.setup()
    renderPage('/explore?page=2')
    await screen.findAllByRole('article')
    expect(store.getState().gigModule.pageInfo.page).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Budget' }))
    await user.click(screen.getByRole('radio', { name: 'Custom' }))
    await user.type(screen.getByLabelText('Up to'), '1000')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(getUrlSearch()).toBe('?maxPrice=1000')
    expect(await screen.findByRole('button', { name: '1' })).toHaveAttribute('aria-current', 'page')
    expect(store.getState().gigModule.pageInfo.page).toBe(1)

    // A sort change goes back to page 1 too
    await user.click(screen.getByRole('button', { name: '2' }))
    expect(getUrlSearch()).toBe('?maxPrice=1000&page=2')
    await user.click(screen.getByRole('button', { name: 'Relevance' }))
    await user.click(screen.getByRole('option', { name: 'Newest arrivals' }))
    expect(getUrlSearch()).toBe('?maxPrice=1000&sortBy=newest')
  })
})
