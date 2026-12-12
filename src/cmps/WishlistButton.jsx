import { useSelector } from 'react-redux'
import { Heart } from 'lucide-react'
import { toggleWishlist } from '../store/wishlist.actions'
import { openLoginModal } from '../store/user.actions'

export function WishlistButton({ gigId, className = '', describedBy }) {
  const isSaved = useSelector((storeState) => storeState.wishlistModule.gigIds.includes(gigId))
  const isLoggedIn = useSelector((storeState) => Boolean(storeState.userModule.user))

  function onToggle(ev) {
    // The heart sits on a gig card, so a click must never open the gig
    ev.preventDefault()
    ev.stopPropagation()

    if (!isLoggedIn) {
      openLoginModal('login')
      return
    }
    // The store changes only after a successful save, so on an error the heart stays as it was
    toggleWishlist(gigId).catch(() => {})
  }

  return (
    <button
      type="button"
      className={['wishlist-button', className, isSaved && 'saved'].filter(Boolean).join(' ')}
      aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
      aria-pressed={isSaved}
      aria-describedby={describedBy}
      onClick={onToggle}
    >
      <Heart size={18} aria-hidden="true" />
    </button>
  )
}
