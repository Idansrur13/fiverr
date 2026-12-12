import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { StartSellingPage } from './StartSellingPage'
import { httpService } from '../services/http.service'
import { store } from '../store/store'
import { LOGOUT, SET_USER } from '../store/user.reducer'

const buyer = {
  id: 'auth-1',
  email: 'maya@test.com',
  fullname: 'Maya Cohen',
  imgUrl: '',
  isSeller: false,
}

function LocationStub() {
  return <p>Page {useLocation().pathname}</p>
}

function renderPage() {
  const user = userEvent.setup()
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/start_selling']}>
        <Routes>
          <Route path="/start_selling" element={<StartSellingPage />} />
          <Route path="*" element={<LocationStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
  return user
}

describe('StartSellingPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    store.dispatch({ type: LOGOUT })
  })

  it('explains the three steps of selling', () => {
    store.dispatch({ type: SET_USER, user: buyer })
    renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Work your way' })).toHaveClass(
      'page-title',
    )
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['1. Create a Gig', '2. Deliver great work', '3. Get paid'])
  })

  it('turns the user into a seller and goes to the new gig form', async () => {
    store.dispatch({ type: SET_USER, user: buyer })
    const postSpy = vi.spyOn(httpService, 'post').mockResolvedValue({ ...buyer, isSeller: true })
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue({ ...buyer, isSeller: true })
    const user = renderPage()

    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Page /seller/gigs/new')).toBeInTheDocument()
    expect(postSpy).toHaveBeenCalledWith('users/me/seller')
    expect(getSpy).toHaveBeenCalledWith('users/me')
    expect(store.getState().userModule.user.isSeller).toBe(true)
  })

  it('sends a seller straight to the dashboard', () => {
    store.dispatch({ type: SET_USER, user: { ...buyer, isSeller: true } })
    renderPage()

    expect(screen.getByText('Page /seller/dashboard')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()
  })

  it('shows the error when the request fails', async () => {
    store.dispatch({ type: SET_USER, user: buyer })
    vi.spyOn(httpService, 'post').mockRejectedValue(new Error('Request failed with status 500'))
    const user = renderPage()

    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not make you a seller. Please try again.',
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Work your way' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    expect(store.getState().userModule.user.isSeller).toBe(false)
  })
})
