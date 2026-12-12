import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { ImgCarousel } from './ImgCarousel'
import { WishlistButton } from './WishlistButton'
import { LevelBadge } from './LevelBadge'
import { formatPrice } from '../../shared/pricing.service.js'

export function GigPreview({ gig }) {
  const { id, title, price, packages = [], images = [], owner, reviews = [] } = gig
  const reviewsCount = reviews.length
  const rating = reviewsCount
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviewsCount
    : 0

  const startingPrice =
    price ??
    (packages.length
      ? Math.min(...packages.map((pkg) => Number(pkg.price)).filter((val) => !Number.isNaN(val)))
      : null)

  return (
    <article className="gig-preview">
      {/* The heart sits on the image, next to the image link and not inside it */}
      <div className="gig-preview-media">
        <ImgCarousel images={images} alt={title} linkTo={`/gig/${id}`} />
        <WishlistButton gigId={id} />
      </div>
      {/* The seller and the gig are two links side by side, never one inside the other */}
      <div className="gig-preview-seller">
        <Link to={`/user/${owner.id}`} className="gig-preview-seller-link">
          <img className="gig-preview-avatar" src={owner.imgUrl} alt="" />
          <span className="gig-preview-seller-name">{owner.fullname}</span>
        </Link>
        <LevelBadge level={owner.level} className="gig-preview-level" />
      </div>
      <Link to={`/gig/${id}`} className="gig-preview-link">
        <h3 className="gig-preview-title">{title}</h3>
        {reviewsCount > 0 && (
          <p className="gig-preview-rating">
            <Star size={16} className="gig-preview-star" aria-hidden="true" />
            <span className="gig-preview-rating-value">{rating.toFixed(1)}</span>
            <span className="gig-preview-reviews-count">({reviewsCount})</span>
          </p>
        )}
        {startingPrice != null && <p className="gig-preview-price">From {formatPrice(startingPrice)}</p>}
      </Link>
    </article>
  )
}
