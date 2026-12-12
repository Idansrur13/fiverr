import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { GigPreview } from './GigPreview'
import { store } from '../store/store'
import demoGigs from '../data/gigs.json'

const gig = demoGigs.find((demoGig) => demoGig.id === 'g101')

function renderPreview(gigToRender = gig) {
  render(
    <Provider store={store}>
      <MemoryRouter>
        <GigPreview gig={gigToRender} />
      </MemoryRouter>
    </Provider>,
  )
}

describe('GigPreview', () => {
  it('renders the gig title, seller name and starting price', () => {
    renderPreview()
    expect(screen.getByRole('heading', { name: gig.title })).toBeInTheDocument()
    expect(screen.getByText(gig.owner.fullname)).toBeInTheDocument()
    expect(screen.getByText('From $45')).toBeInTheDocument()
    expect(screen.getByText('Top Rated')).toBeInTheDocument()
  })

  it('formats the starting price with a thousands separator', () => {
    renderPreview({ ...gig, price: 1500, packages: undefined })
    expect(screen.getByText('From $1,500')).toBeInTheDocument()
  })

  it('renders the Top Rated badge with diamonds', () => {
    // g101's seller is TOP_RATED in the demo data
    renderPreview()
    const badge = screen.getByText('Top Rated')

    expect(badge).toHaveClass('level-badge', 'top-rated')
    expect(within(badge).getByText('◆◆◆')).toHaveAttribute('aria-hidden', 'true')
    // The badge sits next to the seller link, not inside it
    expect(badge.closest('a')).toBeNull()
  })

  it('renders a Level 2 seller as text with diamonds and no badge', () => {
    const levelTwoGig = demoGigs.find((demoGig) => demoGig.owner.level === 'LEVEL_2')
    renderPreview(levelTwoGig)
    const level = screen.getByText('Level 2')

    expect(level).not.toHaveClass('top-rated')
    expect(within(level).getByText('◆◆◇')).toBeInTheDocument()
  })

  it('renders the rating and the reviews count', () => {
    // g103: the seller's rating is 4.6, but the gig's own 4 reviews average 4.25
    const gigWithMixedReviews = demoGigs.find((demoGig) => demoGig.id === 'g103')
    renderPreview(gigWithMixedReviews)

    expect(screen.getByText('4.3')).toBeInTheDocument()
    expect(screen.queryByText('4.6')).not.toBeInTheDocument()
    expect(screen.getByText('(4)')).toBeInTheDocument()
  })

  it('hides the rating when the gig has no reviews', () => {
    renderPreview({ ...gig, reviews: [] })
    expect(screen.queryByText(/\(\d+\)/)).not.toBeInTheDocument()
  })

  it('links to the gig details page', () => {
    renderPreview()
    const gigLinks = screen
      .getAllByRole('link')
      .filter((link) => !link.closest('.gig-preview-seller'))
    expect(gigLinks.length).toBeGreaterThan(0)
    gigLinks.forEach((link) => expect(link).toHaveAttribute('href', `/gig/${gig.id}`))
  })

  it('links the seller to their profile, outside the gig link', () => {
    renderPreview()
    const sellerLink = screen.getByRole('link', { name: gig.owner.fullname })

    expect(sellerLink).toHaveAttribute('href', `/user/${gig.owner.id}`)
    expect(sellerLink.parentElement.closest('a')).toBeNull()
    expect(sellerLink.querySelector('a')).toBeNull()
  })

  it('keeps the carousel buttons outside the links', () => {
    renderPreview()
    screen.getAllByRole('button').forEach((button) => {
      expect(button.closest('a')).toBeNull()
    })
  })
})
