import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { GigList } from '../cmps/GigList'
import { wishlistService } from '../services/wishlist.service'
import { restoreWishlist } from '../store/wishlist.actions'

export function WishlistPage() {
  const gigIds = useSelector((storeState) => storeState.wishlistModule.gigIds)
  const isWishlistLoaded = useSelector((storeState) => storeState.wishlistModule.isLoaded)
  const userId = useSelector((storeState) => storeState.userModule.user?.id)
  // status: 'loading' | 'ready' | 'error'
  const [result, setResult] = useState({ status: 'loading', gigs: [] })
  const { status, gigs } = result

  // The saved gigs from GET /api/wishlist (the DB, so real gigs, on every device)
  useEffect(() => {
    let ignore = false

    wishlistService
      .queryGigs()
      .then((savedGigs) => {
        if (ignore) return
        restoreWishlist(savedGigs)
        setResult({ status: 'ready', gigs: savedGigs })
      })
      .catch(() => {
        if (!ignore) setResult({ status: 'error', gigs: [] })
      })

    return () => {
      ignore = true
    }
  }, [userId])

  // Filtered by the store's ids, so removing a heart here takes the gig off the page right away
  const savedGigs = gigs.filter((gig) => gigIds.includes(gig.id))

  function renderContent() {
    if (status === 'error') {
      return (
        <p className="wishlist-page-status error">Couldn't load your wishlist. Please try again.</p>
      )
    }
    // "Empty" only once both the page's gigs and the hearts' ids arrived (no flash on refresh)
    if (status === 'loading' || !isWishlistLoaded) {
      return <p className="wishlist-page-status">Loading…</p>
    }
    return savedGigs.length ? <GigList gigs={savedGigs} /> : <WishlistEmpty />
  }

  return (
    <section className="wishlist-page">
      <h1 className="page-title">My Wishlist</h1>
      {renderContent()}
    </section>
  )
}

function WishlistEmpty() {
  return (
    <div className="wishlist-page-empty">
      <h2>Your wishlist is empty</h2>
      <p>Tap the heart on any gig to save it here.</p>
      <Link to="/explore" className="wishlist-page-explore">
        Explore gigs
      </Link>
    </div>
  )
}
