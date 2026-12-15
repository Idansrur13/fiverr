import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { GigSaveShare } from './GigSaveShare'
import { AppLoginModal } from './AppLoginModal'
import { store } from '../store/store'
import { SET_WISHLIST } from '../store/wishlist.reducer'
import { CLOSE_LOGIN_MODAL, LOGOUT, SET_USER } from '../store/user.reducer'
import { wishlistService } from '../services/wishlist.service'

const gig = { id: 'g101', title: 'I will design a logo' }
const loggedinUser = { id: 'auth-1', email: 'maya@test.com', fullname: 'Maya Cohen', imgUrl: '' }

function renderSaveShare() {
  return render(
    <Provider store={store}>
      <GigSaveShare gig={gig} />
      <AppLoginModal />
    </Provider>,
  )
}

describe('GigSaveShare', () => {
  beforeEach(() => {
    localStorage.clear()
    act(() => {
      store.dispatch({ type: SET_USER, user: loggedinUser })
      store.dispatch({ type: SET_WISHLIST, gigIds: [] })
      store.dispatch({ type: CLOSE_LOGIN_MODAL })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('counts the saves of other users and adds the own save', async () => {
    // Two other users saved the gig (the count comes from GET /api/wishlist/[gigId], #143)
    const countSpy = vi.spyOn(wishlistService, 'countSaves').mockResolvedValue(2)
    vi.spyOn(wishlistService, 'add').mockResolvedValue({ gigId: gig.id })
    renderSaveShare()

    expect(await screen.findByText('2')).toBeInTheDocument()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Save to list')

    await userEvent.click(screen.getByRole('button', { name: 'Save to wishlist' }))

    expect(await screen.findByText('3')).toBeInTheDocument()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Remove from list')
    expect(
      screen.getByRole('button', { name: 'Remove from wishlist' }),
    ).toHaveAccessibleDescription('Remove from list')
    expect(countSpy).toHaveBeenCalledWith(gig.id, loggedinUser.id)
  })

  it('opens the more menu and closes it on Escape', async () => {
    const user = userEvent.setup()
    renderSaveShare()
    const moreBtn = screen.getByRole('button', { name: 'More options' })

    await user.click(moreBtn)
    const reportItem = within(screen.getByRole('menu')).getByRole('menuitem', {
      name: 'Report an issue',
    })
    expect(moreBtn).toHaveAttribute('aria-expanded', 'true')
    expect(reportItem).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(moreBtn).toHaveFocus()
  })

  it('opens the report dialog for a logged in user', async () => {
    const user = userEvent.setup()
    renderSaveShare()

    await user.click(screen.getByRole('button', { name: 'More options' }))
    await user.click(screen.getByRole('menuitem', { name: 'Report an issue' }))

    expect(await screen.findByRole('dialog', { name: 'Report an issue' })).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('asks a logged out user to sign in before reporting', async () => {
    const user = userEvent.setup()
    act(() => {
      store.dispatch({ type: LOGOUT })
    })
    renderSaveShare()

    await user.click(screen.getByRole('button', { name: 'More options' }))
    await user.click(screen.getByRole('menuitem', { name: 'Report an issue' }))

    expect(screen.getByRole('dialog', { name: 'Sign in to your account' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Report an issue' })).not.toBeInTheDocument()
  })
})
