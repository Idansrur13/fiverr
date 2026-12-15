import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { Provider } from 'react-redux'
import { FreelancerStories } from './FreelancerStories'
import { store } from '../store/store'
import { CLOSE_LOGIN_MODAL, LOGOUT, SET_USER } from '../store/user.reducer'

function renderStories() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<FreelancerStories />} />
          <Route path="/start_selling" element={<h1>Become a seller page</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('FreelancerStories', () => {
  afterEach(() => {
    act(() => {
      store.dispatch({ type: LOGOUT })
      store.dispatch({ type: CLOSE_LOGIN_MODAL })
    })
  })

  it('renders the three freelancer stories', () => {
    renderStories()

    expect(screen.getByRole('heading', { name: 'Hire people, not profiles' })).toBeInTheDocument()
    const stories = within(
      screen.getByRole('region', { name: 'Hire people, not profiles' }),
    ).getAllByRole('listitem')
    expect(stories).toHaveLength(3)
    expect(within(stories[0]).getByRole('heading', { name: 'Maya Cohen' })).toBeVisible()
    expect(stories[0]).toHaveTextContent('Brand designer')
    expect(stories[0]).toHaveTextContent('I help small businesses')
  })

  it('links Create your makerr profile to become a seller', async () => {
    const user = userEvent.setup()
    act(() => {
      store.dispatch({
        type: SET_USER,
        user: { id: 'u1', fullname: 'Maya Cohen', isSeller: false },
      })
    })
    renderStories()
    const link = screen.getByRole('link', { name: 'Create your makerr profile' })

    expect(link).toHaveAttribute('href', '/start_selling')
    await user.click(link)
    expect(screen.getByRole('heading', { name: 'Become a seller page' })).toBeInTheDocument()
  })

  it('opens the join modal instead when logged out', async () => {
    const user = userEvent.setup()
    act(() => {
      store.dispatch({ type: LOGOUT })
    })
    renderStories()

    await user.click(screen.getByRole('link', { name: 'Create your makerr profile' }))
    expect(store.getState().userModule.loginModalMode).toBe('join')
    expect(screen.queryByRole('heading', { name: 'Become a seller page' })).not.toBeInTheDocument()
  })
})
