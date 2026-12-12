import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useParams } from 'react-router-dom'
import { AppFooter } from './AppFooter'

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

function renderFooter({ isMobile = false } = {}) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: isMobile,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/explore" element={<ExploreStub />} />
        <Route path="/categories/:slug" element={<CategoryStub />} />
      </Routes>
      <AppFooter />
    </MemoryRouter>,
  )
}

describe('AppFooter', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the footer columns and links', () => {
    renderFooter()

    ;['Categories', 'For Clients', 'For Freelancers', 'Business Solutions', 'Company'].forEach(
      (title) => {
        expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
      },
    )
    CATEGORY_NAMES.forEach((name) => {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    })
    expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore')
    expect(screen.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/orders')
    expect(screen.getByRole('link', { name: 'Become a makerr Freelancer' })).toHaveAttribute(
      'href',
      '/seller/dashboard',
    )
    expect(screen.getByRole('link', { name: 'My gigs' })).toHaveAttribute('href', '/seller/gigs')
    expect(screen.getByText('How makerr Works')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'How makerr Works' })).not.toBeInTheDocument()
    expect(screen.getByText('About makerr')).toBeInTheDocument()
    expect(screen.getByText('makerr Pro')).toBeInTheDocument()
  })

  it('renders the copyright inside the logo group', () => {
    renderFooter()

    const logo = screen.getByRole('link', { name: 'makerr' })
    expect(logo).toHaveAttribute('href', '/')
    expect(
      within(logo.parentElement).getByText(/© makerr International Ltd\. \d{4}/),
    ).toBeInTheDocument()
  })

  it('renders the social icons, the language and the currency', () => {
    renderFooter()

    const socials = screen.getByRole('list', { name: 'Social media' })
    ;['TikTok', 'Instagram', 'Facebook', 'Pinterest', 'X'].forEach((name) => {
      expect(within(socials).getByRole('img', { name: `makerr on ${name}` })).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '$ USD' })).toBeInTheDocument()
  })

  it('navigates to the category page', async () => {
    const user = userEvent.setup()
    renderFooter()

    await user.click(screen.getByRole('link', { name: 'Music & Audio' }))

    expect(screen.getByRole('heading', { name: 'Category page music-audio' })).toBeInTheDocument()
  })

  it('toggles a column on mobile', async () => {
    const user = userEvent.setup()
    renderFooter({ isMobile: true })
    const toggle = screen.getByRole('button', { name: 'Categories' })

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Music & Audio' })).not.toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Music & Audio' })).toBeInTheDocument()
    // Only the clicked column opens
    expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Music & Audio' })).not.toBeInTheDocument()
  })
})
