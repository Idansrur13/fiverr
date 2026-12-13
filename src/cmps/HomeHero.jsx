import { useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Search, TrendingUp } from 'lucide-react'
import { SearchBar } from './SearchBar'
import { setFilterBy } from '../store/gig.actions'
import { utilService } from '../services/util.service'

// Every text finds at least one title in src/data/gigs.json (tested)
const QUICK_SEARCHES = ['minimalist logo', 'React website', 'AI chatbot']

// The label is what the user sees; `txt` is what's searched
const TRENDING_SEARCHES = [
  { label: 'Social Media Posts', txt: 'social media posts' },
  { label: 'YouTube Thumbnail', txt: 'youtube thumbnail' },
  { label: 'Female Voice Over', txt: 'female voice over' },
  { label: 'Explainer Animation', txt: 'explainer animation' },
  { label: 'Shopify Store', txt: 'shopify store' },
  { label: 'Podcast Intro', txt: 'podcast intro' },
  { label: 'Pitch Deck', txt: 'pitch deck' },
  { label: 'Business Plan', txt: 'business plan' },
]

const TABS = [
  { id: 'quick', label: 'Quick search', icon: <Search size={16} aria-hidden="true" /> },
  { id: 'trending', label: 'Trending searches', icon: <TrendingUp size={16} aria-hidden="true" /> },
]

const HERO_VIDEO_URL = '/videos/home-hero.mp4'
const HERO_POSTER_URL = '/videos/home-hero-poster.jpg'

// Text wordmarks: we don't have the companies' official logo files
const TRUSTED_BY = ['Meta', 'Google', 'Netflix', 'P&G', 'PayPal', 'Payoneer']

export function HomeHero() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('quick')
  // A quick search row fills the field: the search bar starts again with that text
  const [quickTxt, setQuickTxt] = useState(null)
  const tabRefs = useRef({})
  const panelId = useId()

  function onTrendingClick(txt) {
    setFilterBy({ txt, category: '' })
    navigate(utilService.getExploreUrl({ txt }))
  }

  // ← and → move between the two tabs, like any tab list
  function onTabKeyDown(ev) {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return
    ev.preventDefault()
    const idx = TABS.findIndex(({ id }) => id === activeTab)
    const step = ev.key === 'ArrowRight' ? 1 : -1
    const nextTab = TABS[(idx + step + TABS.length) % TABS.length].id
    setActiveTab(nextTab)
    tabRefs.current[nextTab]?.focus()
  }

  return (
    <section className="home-hero full main-layout">
      <video
        className="home-hero-video"
        src={HERO_VIDEO_URL}
        poster={HERO_POSTER_URL}
        autoPlay
        muted
        loop
        playsInline
        aria-hidden="true"
      />
      <div className="home-hero-content">
        <h1>Hire talent obsessed with getting it right</h1>

        <div className="home-hero-panel">
          <SearchBar
            key={quickTxt ?? ''}
            placeholder="Search for any service..."
            initialTxt={quickTxt ?? undefined}
            autoFocus={quickTxt !== null}
          />

          <div className="home-hero-ideas">
            <div className="home-hero-tabs" role="tablist" aria-label="Search ideas">
              {TABS.map(({ id, label, icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`${panelId}-${id}`}
                  ref={(el) => (tabRefs.current[id] = el)}
                  aria-selected={activeTab === id}
                  aria-controls={panelId}
                  tabIndex={activeTab === id ? 0 : -1}
                  className={activeTab === id ? 'active' : ''}
                  onClick={() => setActiveTab(id)}
                  onKeyDown={onTabKeyDown}
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>

            <div
              className="home-hero-tab-panel"
              role="tabpanel"
              id={panelId}
              aria-labelledby={`${panelId}-${activeTab}`}
            >
              {activeTab === 'quick' ? (
                <ul className="home-hero-quick" aria-label="Quick searches">
                  {QUICK_SEARCHES.map((txt) => (
                    <li key={txt}>
                      <button type="button" onClick={() => setQuickTxt(txt)}>
                        {txt}
                        <ArrowUpRight size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="home-hero-trending" aria-label="Trending searches">
                  {TRENDING_SEARCHES.map(({ label, txt }) => (
                    <li key={txt}>
                      <button type="button" onClick={() => onTrendingClick(txt)}>
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="home-hero-trusted">
        <span>Trusted by:</span>
        <ul aria-label="Trusted by">
          {TRUSTED_BY.map((company) => (
            <li key={company}>{company}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
