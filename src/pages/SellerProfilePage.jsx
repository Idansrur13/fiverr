import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Languages, MapPin, Star } from 'lucide-react'
import { SellerServiceCard } from '../cmps/SellerServiceCard'
import { ReviewList } from '../cmps/ReviewList'
import { LevelBadge } from '../cmps/LevelBadge'
import { userService } from '../services/user.service'

// How long a smooth scroll after a tab click takes
const TAB_CLICK_SCROLL_MS = 1000

const TABS = [
  { id: 'about', label: 'About Me' },
  { id: 'services', label: 'Services' },
  { id: 'reviews', label: 'Reviews' },
]

export function SellerProfilePage() {
  const { userId } = useParams()
  // The result remembers which userId it's for, so a new userId shows the skeleton by itself
  // status: 'ready' | 'not-found' | 'error'
  const [result, setResult] = useState({ userId: null, seller: null, status: null })
  const [activeTabId, setActiveTabId] = useState(TABS[0].id)
  const sectionRefs = useRef({})
  // After a tab click the page scrolls smoothly; until it's done, the click decides the tab
  const tabClickTimeRef = useRef(-Infinity)

  useEffect(() => {
    let ignore = false

    userService
      .getById(userId)
      .then((seller) => {
        if (!ignore) setResult({ userId, seller, status: 'ready' })
      })
      .catch((err) => {
        if (ignore) return
        setResult({ userId, seller: null, status: err.status === 404 ? 'not-found' : 'error' })
      })

    return () => {
      ignore = true
    }
  }, [userId])

  const isReady = result.userId === userId && result.status === 'ready'

  // The active tab follows the section in view (under the header and the tabs)
  useEffect(() => {
    if (!isReady || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (performance.now() - tabClickTimeRef.current < TAB_CLICK_SCROLL_MS) return
        const visible = entries.find((entry) => entry.isIntersecting)
        if (visible) setActiveTabId(visible.target.id)
      },
      { rootMargin: '-30% 0px -60% 0px' },
    )
    Object.values(sectionRefs.current).forEach((section) => section && observer.observe(section))
    return () => observer.disconnect()
  }, [isReady])

  function onTabClick(ev, tabId) {
    ev.preventDefault()
    // The event's time (the same clock as performance.now), not Date.now in a render function
    tabClickTimeRef.current = ev.timeStamp
    setActiveTabId(tabId)
    sectionRefs.current[tabId]?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const { seller, status } = result
  if (result.userId !== userId) {
    return <SellerProfileSkeleton />
  }
  if (status === 'not-found') {
    return (
      <section className="seller-profile-status">
        <h1>Seller not found</h1>
        <p>This seller doesn't exist or is no longer available.</p>
      </section>
    )
  }
  if (status === 'error') {
    return (
      <p className="seller-profile-status error">Couldn't load this seller. Please try again.</p>
    )
  }

  const { username, fullname, imgUrl, level, about, country, languages, rating, reviewsCount } =
    seller
  const tagline = getTagline(about)

  return (
    <section className="seller-profile-page">
      <div className="seller-profile-main">
        <header className="seller-profile-header">
          <img className="seller-profile-avatar" src={imgUrl} alt="" />
          <div className="seller-profile-intro">
            <div className="seller-profile-name-row">
              <h1>{fullname}</h1>
              {username && <span className="seller-profile-username">@{username}</span>}
            </div>
            <div className="seller-profile-meta">
              <LevelBadge level={level} />
              {reviewsCount > 0 && (
                <p className="seller-profile-rating">
                  <Star size={16} className="seller-profile-star" aria-hidden="true" />
                  <strong>{rating.toFixed(1)}</strong>
                  <span>({reviewsCount} reviews)</span>
                </p>
              )}
            </div>
            {tagline && <p className="seller-profile-tagline">{tagline}</p>}
            {(country || languages.length > 0) && (
              <ul className="seller-profile-details">
                {country && (
                  <li>
                    <MapPin size={16} aria-hidden="true" />
                    <span className="visually-hidden">From </span>
                    {country}
                  </li>
                )}
                {languages.length > 0 && (
                  <li>
                    <Languages size={16} aria-hidden="true" />
                    <span className="visually-hidden">Speaks </span>
                    {languages.join(', ')}
                  </li>
                )}
              </ul>
            )}
          </div>
        </header>

        <nav className="seller-profile-tabs" aria-label="Profile sections">
          {TABS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className={id === activeTabId ? 'active' : ''}
              aria-current={id === activeTabId ? 'true' : undefined}
              onClick={(ev) => onTabClick(ev, id)}
            >
              {label}
            </a>
          ))}
        </nav>

        <section
          id="about"
          className="seller-profile-section"
          ref={(el) => (sectionRefs.current.about = el)}
        >
          <h2>About me</h2>
          <p className="seller-profile-about">
            {about || "This seller hasn't written about themselves yet."}
          </p>
        </section>

        <section
          id="services"
          className="seller-profile-section"
          ref={(el) => (sectionRefs.current.services = el)}
        >
          <h2>See my services</h2>
          {seller.gigs.length ? (
            <ul className="seller-profile-services">
              {seller.gigs.map((gig) => (
                <li key={gig.id}>
                  <SellerServiceCard gig={gig} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="seller-profile-empty">{fullname} has no active gigs right now.</p>
          )}
        </section>

        <section
          id="reviews"
          className="seller-profile-section"
          ref={(el) => (sectionRefs.current.reviews = el)}
        >
          <h2>Reviews</h2>
          {reviewsCount > 0 && (
            <p className="seller-profile-reviews-summary">
              <Star size={18} className="seller-profile-star" aria-hidden="true" />
              <strong>{rating.toFixed(1)}</strong>
              <span>
                {reviewsCount} {reviewsCount === 1 ? 'review' : 'reviews'} for this seller
              </span>
            </p>
          )}
          <ReviewList reviews={seller.reviews ?? []} />
        </section>
      </div>

      <aside className="seller-profile-contact" aria-label={`Contact ${fullname}`}>
        <div className="seller-profile-contact-seller">
          <img src={imgUrl} alt="" />
          <p>{fullname}</p>
        </div>
        {/* No messages yet: disabled, like Contact me in AboutSeller on the gig page */}
        <button type="button" className="seller-profile-contact-btn" disabled>
          Contact me
        </button>
      </aside>
    </section>
  )
}

// The one-line description under the name: the first sentence of "about"
function getTagline(about) {
  if (!about) return ''
  return about.split(/(?<=[.!?])\s/)[0]
}

// Grey placeholders in the shape of the header and the contact card, while the profile loads
function SellerProfileSkeleton() {
  return (
    <section
      className="seller-profile-page seller-profile-skeleton"
      aria-busy="true"
      aria-label="Loading seller"
    >
      <div className="seller-profile-main" aria-hidden="true">
        <div className="seller-profile-header">
          <div className="seller-profile-avatar skeleton-block" />
          <div className="seller-profile-intro">
            <div className="skeleton-block skeleton-line wide" />
            <div className="skeleton-block skeleton-line" />
            <div className="skeleton-block skeleton-line" />
          </div>
        </div>
      </div>
      <div className="seller-profile-contact" aria-hidden="true">
        <div className="skeleton-block skeleton-line" />
        <div className="skeleton-block skeleton-button" />
      </div>
    </section>
  )
}
