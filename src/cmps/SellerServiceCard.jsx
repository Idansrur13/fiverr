import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { categoryService } from '../services/category.service'
import { formatPrice } from '../../shared/pricing.service.js'
import { utilService } from '../services/util.service'

// A horizontal service card on the seller's profile, like fiverr.com:
// the image on the left, then the category, the title, the stars, the price and More details
export function SellerServiceCard({ gig }) {
  const { id, title, price, category, images = [], rating, reviewsCount = 0 } = gig
  const filledStars = Math.round(rating ?? 0)

  return (
    <article className="seller-service-card">
      <Link to={`/gig/${id}`} className="seller-service-card-img" tabIndex={-1} aria-hidden="true">
        <img src={images[0]} alt="" />
      </Link>
      <div className="seller-service-card-body">
        {category && (
          <p className="seller-service-card-category">
            {categoryService.getCategoryName(category)}
          </p>
        )}
        <h3 className="seller-service-card-title">
          <Link to={`/gig/${id}`}>{title}</Link>
        </h3>
        {reviewsCount > 0 && (
          <p className="seller-service-card-rating">
            <span className="seller-service-card-stars" aria-hidden="true">
              {Array.from({ length: 5 }, (_, idx) => (
                <Star key={idx} size={14} className={idx < filledStars ? 'filled' : 'empty'} />
              ))}
            </span>
            <strong>{rating.toFixed(1)}</strong>
            <span className="seller-service-card-count">
              ({utilService.formatReviewsCount(reviewsCount)})
            </span>
          </p>
        )}
        <p className="seller-service-card-price">From {formatPrice(price)}</p>
        <Link to={`/gig/${id}`} className="seller-service-card-details">
          More details
        </Link>
      </div>
    </article>
  )
}
