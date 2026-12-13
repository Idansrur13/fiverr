import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Star } from 'lucide-react'
import { gigService } from '../services/gig.service'
import { categoryService } from '../services/category.service'
import { userService } from '../services/user.service'
import { utilService } from '../services/util.service'

// fiverr.com's three cards, each mapped to our categories (every tag is a category slug)
const CARDS = [
  { title: 'Build your product', categories: ['programming-tech', 'ai-services'] },
  { title: 'Create your visuals', categories: ['graphics-design', 'video-animation'] },
  {
    title: 'Grow your business',
    categories: ['digital-marketing', 'writing-translation', 'business'],
  },
]

const SELLERS_COUNT = 3

// The new fiverr.com home's Business essentials (#199): one open card with the top sellers of
// the chosen category, and two narrow ones that open on click
export function BusinessEssentials() {
  const [openIdx, setOpenIdx] = useState(0)
  const [selectedSlug, setSelectedSlug] = useState(CARDS[0].categories[0])
  // The answer remembers its category, so a new tag shows the skeleton by itself
  // status: 'ready' | 'error'
  const [result, setResult] = useState({ slug: null, sellers: [], status: null })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let ignore = false
    gigService
      .getTopSellers(selectedSlug, SELLERS_COUNT)
      .then((sellers) => {
        if (!ignore) setResult({ slug: selectedSlug, sellers, status: 'ready' })
      })
      .catch(() => {
        if (!ignore) setResult({ slug: selectedSlug, sellers: [], status: 'error' })
      })
    return () => {
      ignore = true
    }
  }, [selectedSlug, retryCount])

  function onOpenCard(idx) {
    setOpenIdx(idx)
    setSelectedSlug(CARDS[idx].categories[0])
  }

  const isLoading = result.slug !== selectedSlug

  return (
    <section
      className="business-essentials full main-layout"
      id="business-essentials"
      aria-labelledby="business-essentials-title"
    >
      <div className="business-essentials-content">
        <h2 id="business-essentials-title">Business essentials</h2>
        <div className="business-essentials-cards">
          {CARDS.map((card, idx) =>
            idx === openIdx ? (
              <article key={card.title} className="business-essentials-card open">
                <h3>{card.title}</h3>
                <ul className="business-essentials-tags" aria-label={`${card.title} categories`}>
                  {card.categories.map((slug) => (
                    <li key={slug}>
                      <button
                        type="button"
                        className={slug === selectedSlug ? 'active' : ''}
                        aria-pressed={slug === selectedSlug}
                        onClick={() => setSelectedSlug(slug)}
                      >
                        {categoryService.getCategoryName(slug)}
                      </button>
                    </li>
                  ))}
                </ul>
                <SellersList
                  isLoading={isLoading}
                  status={result.status}
                  sellers={result.sellers}
                  onRetry={() => setRetryCount((count) => count + 1)}
                />
                <Link
                  to={utilService.getExploreUrl({ category: selectedSlug })}
                  className="business-essentials-more"
                >
                  Show more talent
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ) : (
              <button
                key={card.title}
                type="button"
                className="business-essentials-card closed"
                aria-expanded="false"
                onClick={() => onOpenCard(idx)}
              >
                <span className="business-essentials-card-title">{card.title}</span>
                <span className="business-essentials-show">
                  Show talent
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
              </button>
            ),
          )}
        </div>
      </div>
    </section>
  )
}

function SellersList({ isLoading, status, sellers, onRetry }) {
  if (isLoading) {
    return (
      <ul className="business-essentials-sellers" aria-busy="true" aria-label="Loading freelancers">
        {Array.from({ length: SELLERS_COUNT }, (_, idx) => (
          <li key={idx} className="business-essentials-skeleton" />
        ))}
      </ul>
    )
  }
  if (status === 'error') {
    return (
      <div className="business-essentials-message" role="alert">
        <p>Couldn&apos;t load the freelancers.</p>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
  if (!sellers.length) {
    return <p className="business-essentials-message">No freelancers in this category yet.</p>
  }

  return (
    <ul className="business-essentials-sellers" aria-label="Top freelancers">
      {sellers.map((seller) => (
        <li key={seller.id}>
          <Link to={`/user/${seller.id}`} className="business-essentials-seller">
            <img src={seller.imgUrl} alt="" />
            <span className="business-essentials-seller-name">{seller.fullname}</span>
            <span className="business-essentials-seller-level">
              {userService.getLevelLabel(seller.level)}
            </span>
            {seller.reviewsCount > 0 && (
              <span className="business-essentials-seller-rating">
                <Star size={14} aria-hidden="true" />
                {seller.rating.toFixed(1)}
                <span>({formatReviewsCount(seller.reviewsCount)})</span>
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}

// fiverr.com's count on a freelancer card: 581, 1.0k, 5.8k (a decimal, rounded down). The gig
// card's "1k+" (utilService.formatReviewsCount) is a different format.
function formatReviewsCount(count) {
  if (count < 1000) return String(count)
  return `${(Math.floor(count / 100) / 10).toFixed(1)}k`
}
