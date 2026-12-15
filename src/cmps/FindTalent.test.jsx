import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { FindTalent } from './FindTalent'
import { store } from '../store/store'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'

function ExploreStub() {
  return <h1>Explore page {useLocation().search}</h1>
}

function renderFindTalent() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<FindTalent />} />
          <Route path="/explore" element={<ExploreStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('FindTalent', () => {
  beforeEach(() => {
    setFilterBy(gigService.getDefaultFilter())
  })

  it('searches from Find freelance talent and goes to explore', async () => {
    const user = userEvent.setup()
    renderFindTalent()

    await user.type(screen.getByRole('combobox', { name: 'Search services' }), 'logo{Enter}')

    expect(store.getState().gigModule.filterBy.txt).toBe('logo')
    expect(screen.getByRole('heading', { name: 'Explore page ?txt=logo' })).toBeInTheDocument()
  })

  it('links Browse services to explore, without a Schedule a call line', () => {
    renderFindTalent()

    expect(screen.getByRole('heading', { name: 'Hire with an AI headhunter' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse services' })).toHaveAttribute(
      'href',
      '/explore',
    )
    expect(screen.queryByText(/schedule a call/i)).not.toBeInTheDocument()
  })
})
