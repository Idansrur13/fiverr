import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { PopularServices } from './PopularServices'
import { store } from '../store/store'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'

function ExploreStub() {
  return <h1>Explore page {useLocation().search}</h1>
}

function renderServices() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<PopularServices />} />
          <Route path="/explore" element={<ExploreStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

// jsdom has no layout, so the list gets the sizes a browser would give it:
// 7 cards of 208px in a 600px-wide list
function setListScroll({ scrollLeft = 0, clientWidth = 600, scrollWidth = 1456 } = {}) {
  const list = screen.getByRole('list')
  Object.defineProperties(list, {
    clientWidth: { value: clientWidth, configurable: true },
    scrollWidth: { value: scrollWidth, configurable: true },
    scrollLeft: { value: scrollLeft, configurable: true, writable: true },
  })
  list.firstElementChild.getBoundingClientRect = () => ({ width: 208 })
  fireEvent.scroll(list)
  return list
}

describe('PopularServices', () => {
  beforeEach(() => {
    setFilterBy(gigService.getDefaultFilter())
  })

  it('renders the popular services', () => {
    renderServices()

    expect(screen.getByRole('heading', { name: 'Popular services' })).toBeInTheDocument()
    ;['Website Development', 'Logo Design', 'Video Editing', 'Voice Over'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    })
  })

  it('navigates to /explore filtered by category on click', async () => {
    const user = userEvent.setup()
    setFilterBy({ txt: 'old search' })
    renderServices()

    await user.click(screen.getByRole('button', { name: 'Logo Design' }))

    const { filterBy } = store.getState().gigModule
    expect(filterBy.category).toBe('graphics-design')
    expect(filterBy.txt).toBe('logo')
    expect(
      screen.getByRole('heading', { name: 'Explore page ?txt=logo&category=graphics-design' }),
    ).toBeInTheDocument()
  })

  it('gives every service its own non-empty list of gigs', async () => {
    const user = userEvent.setup()
    renderServices()
    const names = within(screen.getByRole('list'))
      .getAllByRole('button')
      .map((button) => button.textContent.trim())
    const resultsByService = {}

    for (const name of names) {
      cleanup()
      renderServices()
      await user.click(screen.getByRole('button', { name }))
      const gigs = await gigService.query(store.getState().gigModule.filterBy)
      expect(gigs.length, `"${name}" finds no gigs`).toBeGreaterThan(0)
      resultsByService[name] = gigs.map((gig) => gig.id).join(',')
    }

    const uniqueLists = new Set(Object.values(resultsByService))
    expect(uniqueLists.size).toBe(names.length)
  })

  it('hides the previous arrow at the start', () => {
    renderServices()
    setListScroll({ scrollLeft: 0 })

    expect(screen.queryByRole('button', { name: 'Previous services' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next services' })).toBeInTheDocument()
  })

  it('hides the next arrow at the end', () => {
    renderServices()
    setListScroll({ scrollLeft: 856 })

    expect(screen.getByRole('button', { name: 'Previous services' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next services' })).not.toBeInTheDocument()
  })

  it('shows both arrows in the middle and none when everything fits', () => {
    renderServices()
    setListScroll({ scrollLeft: 300 })
    expect(screen.getByRole('button', { name: 'Previous services' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next services' })).toBeInTheDocument()

    setListScroll({ scrollLeft: 0, clientWidth: 1456 })
    expect(screen.queryByRole('button', { name: /services$/ })).not.toBeInTheDocument()
  })

  it('scrolls the list on arrow click', async () => {
    const user = userEvent.setup()
    renderServices()
    const list = setListScroll({ scrollLeft: 0 })
    list.scrollBy = vi.fn()

    await user.click(screen.getByRole('button', { name: 'Next services' }))
    // The visible width minus one card: 600 - 208
    expect(list.scrollBy).toHaveBeenLastCalledWith({ left: 392, behavior: 'smooth' })

    setListScroll({ scrollLeft: 392 })
    await user.click(screen.getByRole('button', { name: 'Previous services' }))
    expect(list.scrollBy).toHaveBeenLastCalledWith({ left: -392, behavior: 'smooth' })
  })
})
