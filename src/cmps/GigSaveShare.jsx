import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { WishlistButton } from './WishlistButton'
import { ShareGigModal } from './ShareGigModal'
import { ReportGigModal } from './ReportGigModal'
import { GigMoreMenu } from './GigMoreMenu'
import { wishlistService } from '../services/wishlist.service'
import { openLoginModal } from '../store/user.actions'

export function GigSaveShare({ gig }) {
  const [openModal, setOpenModal] = useState('')
  const [otherSaves, setOtherSaves] = useState({ gigId: null, userId: null, count: 0 })
  const userId = useSelector((storeState) => storeState.userModule.user?.id || '')
  const isSaved = useSelector((storeState) => storeState.wishlistModule.gigIds.includes(gig.id))
  const shareBtnRef = useRef(null)
  const saveTooltipId = `gig-save-tooltip-${gig.id}`
  const isOtherSavesLoaded = otherSaves.gigId === gig.id && otherSaves.userId === userId
  const savesCount = (isOtherSavesLoaded ? otherSaves.count : 0) + (isSaved ? 1 : 0)

  useEffect(() => {
    let isCancelled = false
    wishlistService
      .countSaves(gig.id, userId)
      .then((count) => {
        if (!isCancelled) setOtherSaves({ gigId: gig.id, userId, count })
      })
      .catch(() => {})
    return () => {
      isCancelled = true
    }
  }, [gig.id, userId])

  function closeShare() {
    setOpenModal('')
    shareBtnRef.current?.focus()
  }

  function onReport() {
    if (!userId) {
      openLoginModal('login')
      return
    }
    setOpenModal('report')
  }

  return (
    <div className="gig-save-share">
      <div className="gig-save">
        <span className="gig-save-tooltip" id={saveTooltipId} role="tooltip">
          {isSaved ? 'Remove from list' : 'Save to list'}
        </span>
        <WishlistButton gigId={gig.id} className="gig-save-btn" describedBy={saveTooltipId} />
        <span className="gig-save-count">
          {savesCount.toLocaleString('en-US')}
          <span className="visually-hidden"> saves</span>
        </span>
      </div>
      <button
        type="button"
        className="gig-share-btn"
        ref={shareBtnRef}
        aria-label="Share this Gig"
        aria-haspopup="dialog"
        aria-expanded={openModal === 'share'}
        onClick={() => setOpenModal('share')}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5" />
          <path d="M9 15c0-4.5 3-8 7.5-8H20" />
          <path d="m17 4 3 3-3 3" />
        </svg>
      </button>
      <GigMoreMenu onReport={onReport} />
      {openModal === 'share' && <ShareGigModal gig={gig} onClose={closeShare} />}
      {openModal === 'report' && (
        <ReportGigModal gig={gig} userId={userId} onClose={() => setOpenModal('')} />
      )}
    </div>
  )
}
