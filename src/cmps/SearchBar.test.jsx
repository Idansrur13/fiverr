import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { SearchBar } from './SearchBar'
import { store } from '../store/store'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'

function ExploreStub() {
  return <h1>Explore page {useLocation().search}</h1>
}

function renderSearchBar() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/gig/g101']}>
        <Routes>
          <Route path="/gig/:gigId" element={<SearchBar />} />
          <Route path="/explore" element={<ExploreStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

function getFilterBy() {
  return store.getState().gigModule.filterBy
}

describe('SearchBar', () => {
  beforeEach(() => {
    setFilterBy(gigService.getDefaultFilter())
    // GET /api/gigs/suggestions is tested in tests/api; here it answers like the server
    vi.spyOn(gigService, 'getSuggestions').mockImplementation(async (txt) =>
      ['logo', 'logo design', 'minimalist logo'].filter((suggestion) => suggestion.includes(txt)),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders a search input and a search button', () => {
    renderSearchBar()
    expect(screen.getByRole('combobox', { name: 'Search services' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument()
  })

  it('updates filterBy.txt and navigates to /explore on submit', async () => {
    const user = userEvent.setup()
    renderSearchBar()

    await user.type(screen.getByRole('combobox'), 'logo')
    await user.click(screen.getByRole('button', { name: 'Search' }))

    expect(getFilterBy().txt).toBe('logo')
    expect(screen.getByRole('heading', { name: 'Explore page ?txt=logo' })).toBeInTheDocument()
  })

  it('submits on Enter key', async () => {
    const user = userEvent.setup()
    renderSearchBar()

    await user.type(screen.getByRole('combobox'), 'video editing{Enter}')

    expect(getFilterBy().txt).toBe('video editing')
    expect(
      screen.getByRole('heading', { name: 'Explore page ?txt=video+editing' }),
    ).toBeInTheDocument()
  })

  it('navigates without a txt filter when the input is empty', async () => {
    const user = userEvent.setup()
    setFilterBy({ txt: 'old search' })
    renderSearchBar()

    await user.clear(screen.getByRole('combobox'))
    await user.click(screen.getByRole('button', { name: 'Search' }))

    expect(getFilterBy().txt).toBe('')
    expect(screen.getByRole('heading', { name: 'Explore page' })).toBeInTheDocument()
  })

  it('shows suggestions after typing', async () => {
    const user = userEvent.setup()
    renderSearchBar()
    const input = screen.getByRole('combobox', { name: 'Search services' })

    await user.type(input, 'log')

    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'logo',
      'logo design',
      'minimalist logo',
    ])
    expect(input).toHaveAttribute('aria-expanded', 'true')
    // The typed part is bold
    expect(options[2].querySelector('b')).toHaveTextContent(/^log$/)
    // One request for the whole word, 250ms after typing stopped
    expect(gigService.getSuggestions).toHaveBeenCalledTimes(1)
    expect(gigService.getSuggestions).toHaveBeenCalledWith('log')
  })

  it('moves between suggestions with the arrow keys and searches on Enter', async () => {
    const user = userEvent.setup()
    renderSearchBar()
    const input = screen.getByRole('combobox', { name: 'Search services' })

    await user.type(input, 'log')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}{ArrowDown}')

    const active = screen.getByRole('option', { name: 'logo design' })
    expect(active).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', active.id)

    await user.keyboard('{Enter}')
    expect(getFilterBy().txt).toBe('logo design')
    expect(
      screen.getByRole('heading', { name: 'Explore page ?txt=logo+design' }),
    ).toBeInTheDocument()
  })

  it('closes the suggestions on Escape', async () => {
    const user = userEvent.setup()
    renderSearchBar()
    const input = screen.getByRole('combobox', { name: 'Search services' })

    await user.type(input, 'log')
    await screen.findAllByRole('option')
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-expanded', 'false')
    // Escape keeps the typed text
    expect(input).toHaveValue('log')
  })

  it('searches a suggestion on click', async () => {
    const user = userEvent.setup()
    renderSearchBar()

    await user.type(screen.getByRole('combobox', { name: 'Search services' }), 'log')
    await user.click(await screen.findByRole('option', { name: 'minimalist logo' }))

    expect(getFilterBy().txt).toBe('minimalist logo')
  })

  it('does not ask for suggestions under 2 characters', async () => {
    const user = userEvent.setup()
    renderSearchBar()

    await user.type(screen.getByRole('combobox', { name: 'Search services' }), 'l')
    await new Promise((resolve) => setTimeout(resolve, 300))

    expect(gigService.getSuggestions).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
