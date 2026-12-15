import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Provider } from 'react-redux'
import { HomeHero } from './HomeHero'
import { store } from '../store/store'
import { setFilterBy } from '../store/gig.actions'
import { gigService } from '../services/gig.service'
import demoGigs from '../data/gigs.json'

function ExploreStub() {
  return <h1>Explore page {useLocation().search}</h1>
}

function renderHero() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomeHero />} />
          <Route path="/explore" element={<ExploreStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

function getFilterBy() {
  return store.getState().gigModule.filterBy
}

function findsAGig(txt) {
  return demoGigs.some((gig) => gig.title.toLowerCase().includes(txt.toLowerCase()))
}

describe('HomeHero', () => {
  beforeEach(() => {
    setFilterBy(gigService.getDefaultFilter())
  })

  it('plays the background video muted and on a loop, hidden from screen readers', () => {
    renderHero()
    const video = document.querySelector('.home-hero-video')

    expect(video).toHaveAttribute('src', '/videos/home-hero.mp4')
    expect(video).toHaveAttribute('poster', '/videos/home-hero-poster.jpg')
    expect(video.muted).toBe(true)
    expect(video.autoplay).toBe(true)
    expect(video.loop).toBe(true)
    expect(video).toHaveAttribute('playsinline')
    expect(video).toHaveAttribute('aria-hidden', 'true')
  })

  it('names each tab by its text only, with the icon hidden', () => {
    renderHero()

    for (const name of ['Quick search', 'Trending searches']) {
      const tab = screen.getByRole('tab', { name })
      expect(tab.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('renders the new title', () => {
    renderHero()
    expect(
      screen.getByRole('heading', { name: 'Hire talent obsessed with getting it right' }),
    ).toBeInTheDocument()
  })

  it('searches from the hero and goes to explore', async () => {
    const user = userEvent.setup()
    renderHero()

    await user.type(screen.getByRole('combobox', { name: 'Search services' }), 'logo{Enter}')

    expect(getFilterBy().txt).toBe('logo')
    expect(screen.getByRole('heading', { name: 'Explore page ?txt=logo' })).toBeInTheDocument()
  })

  it('switches between Quick search and Trending searches', async () => {
    const user = userEvent.setup()
    renderHero()
    const quickTab = screen.getByRole('tab', { name: 'Quick search' })
    const trendingTab = screen.getByRole('tab', { name: 'Trending searches' })

    expect(quickTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('list', { name: 'Quick searches' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Trending searches' })).not.toBeInTheDocument()

    await user.click(trendingTab)
    expect(trendingTab).toHaveAttribute('aria-selected', 'true')
    expect(quickTab).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('list', { name: 'Trending searches' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Quick searches' })).not.toBeInTheDocument()

    // The arrow keys move between the tabs too
    await user.keyboard('{ArrowLeft}')
    expect(quickTab).toHaveAttribute('aria-selected', 'true')
    expect(quickTab).toHaveFocus()
  })

  it('fills the search from a quick search row', async () => {
    const user = userEvent.setup()
    renderHero()
    const rows = within(screen.getByRole('list', { name: 'Quick searches' })).getAllByRole('button')

    expect(rows).toHaveLength(3)
    await user.click(rows[1])

    const input = screen.getByRole('combobox', { name: 'Search services' })
    expect(input).toHaveValue(rows[1].textContent)
    expect(input).toHaveFocus()
    // It only fills the field: the search waits for Enter
    expect(getFilterBy().txt).toBe('')

    await user.keyboard('{Enter}')
    expect(getFilterBy().txt).toBe('React website')
  })

  it('searches a trending tag and goes to explore', async () => {
    const user = userEvent.setup()
    setFilterBy({ category: 'music-audio' })
    renderHero()

    await user.click(screen.getByRole('tab', { name: 'Trending searches' }))
    await user.click(screen.getByRole('button', { name: 'Pitch Deck' }))

    expect(getFilterBy().txt).toBe('pitch deck')
    expect(getFilterBy().category).toBe('')
    expect(
      screen.getByRole('heading', { name: 'Explore page ?txt=pitch+deck' }),
    ).toBeInTheDocument()
  })

  it('has only quick searches and trending tags that find a gig in the demo data', async () => {
    const user = userEvent.setup()
    renderHero()
    const quickTexts = within(screen.getByRole('list', { name: 'Quick searches' }))
      .getAllByRole('button')
      .map((row) => row.textContent)
    await user.click(screen.getByRole('tab', { name: 'Trending searches' }))
    // A tag searches its own label (in lower case), as the Pitch Deck test shows
    const trendingLabels = within(screen.getByRole('list', { name: 'Trending searches' }))
      .getAllByRole('button')
      .map((tag) => tag.textContent)

    expect(trendingLabels.length).toBeGreaterThan(0)
    for (const txt of [...quickTexts, ...trendingLabels]) {
      expect(findsAGig(txt), `"${txt}"`).toBe(true)
    }
  })

  it('renders the trusted by row', () => {
    renderHero()
    const trusted = screen.getByRole('list', { name: 'Trusted by' })
    expect(within(trusted).getAllByRole('listitem')).toHaveLength(6)
    expect(within(trusted).getByText('Payoneer')).toBeInTheDocument()
  })
})
