import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Plus } from 'lucide-react'

import { SellerGigTable } from '../cmps/SellerGigTable'
import { loadSellerGigs, removeGig, setGigStatus } from '../store/gig.actions'

const STATUS_TABS = [
  { status: 'ACTIVE', label: 'Active' },
  { status: 'DRAFT', label: 'Draft' },
  { status: 'PAUSED', label: 'Paused' },
]

const STATUS_CHANGE_MSGS = {
  ACTIVE: 'is active again',
  PAUSED: 'is paused, buyers will not see it until you activate it',
  DRAFT: 'moved to drafts',
}

export function SellerGigsPage() {
  const gigs = useSelector((state) => state.gigModule.gigs)
  const [selectedStatus, setSelectedStatus] = useState('ACTIVE')
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState(null)
  const [statusMsg, setStatusMsg] = useState('')

  useEffect(() => {
    let isCancelled = false

    loadSellerGigs()
      .then(() => {
        if (!isCancelled) setHasLoaded(true)
      })
      .catch(() => {
        if (!isCancelled) setError({ msg: 'Could not load your gigs, please try again' })
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  function clearMessages() {
    setError(null)
    setStatusMsg('')
  }

  async function onSetStatus(gig, status) {
    clearMessages()
    try {
      await setGigStatus(gig.id, status)
      setStatusMsg(`"${gig.title}" ${STATUS_CHANGE_MSGS[status]}`)
    } catch (err) {
      const apiMsg = err.response?.status === 400 ? err.response.data?.error : ''
      setError({ msg: apiMsg || 'Could not change the gig status, please try again' })
    }
  }

  async function onRemoveGig(gig) {
    if (!window.confirm(`Delete "${gig.title}"? This cannot be undone.`)) return

    clearMessages()
    try {
      await removeGig(gig.id)
    } catch (err) {
      if (err.response?.status === 409) {
        setError({
          msg: `"${gig.title}" has orders, so it can't be deleted.${
            gig.status === 'ACTIVE' ? ' You can pause it instead, and buyers will not see it.' : ''
          }`,
          gigToPause: gig.status === 'ACTIVE' ? gig : null,
        })
        return
      }
      setError({ msg: 'Could not delete the gig, please try again' })
    }
  }

  const sellerGigs = hasLoaded ? gigs : []
  const visibleGigs = sellerGigs.filter((gig) => gig.status === selectedStatus)
  const selectedTab = STATUS_TABS.find((tab) => tab.status === selectedStatus)

  function getGigsCount(status) {
    return sellerGigs.filter((gig) => gig.status === status).length
  }

  return (
    <section className="seller-gigs-page">
      <header className="seller-gigs-header">
        <h1 className="page-title">My Gigs</h1>
        <Link to="/seller/gigs/new" className="create-gig-btn">
          <Plus size={18} />
          Create a new gig
        </Link>
      </header>

      <div className="status-tabs" role="tablist" aria-label="Gig status">
        {STATUS_TABS.map(({ status, label }) => (
          <button
            key={status}
            id={`status-tab-${status.toLowerCase()}`}
            type="button"
            role="tab"
            className="status-tab"
            aria-selected={status === selectedStatus}
            aria-controls="seller-gigs-panel"
            onClick={() => setSelectedStatus(status)}
          >
            {label} <span className="tab-count">{getGigsCount(status)}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="seller-gigs-error" role="alert">
          <p>{error.msg}</p>
          {error.gigToPause && (
            <button
              type="button"
              className="pause-instead-btn"
              onClick={() => onSetStatus(error.gigToPause, 'PAUSED')}
            >
              Pause gig
            </button>
          )}
        </div>
      )}
      <p className="seller-gigs-status" role="status">
        {statusMsg}
      </p>

      <section
        id="seller-gigs-panel"
        className="seller-gigs-panel"
        role="tabpanel"
        aria-labelledby={`status-tab-${selectedStatus.toLowerCase()}`}
      >
        <h2 className="panel-title">{selectedTab.label} gigs</h2>
        {isLoading ? (
          <p className="panel-msg">Loading...</p>
        ) : visibleGigs.length ? (
          <SellerGigTable gigs={visibleGigs} onSetStatus={onSetStatus} onRemoveGig={onRemoveGig} />
        ) : (
          <div className="panel-empty">
            <p className="panel-msg">No {selectedTab.label.toLowerCase()} gigs to show</p>
            <Link to="/seller/gigs/new" className="panel-create-link">
              Create a gig
            </Link>
          </div>
        )}
      </section>
    </section>
  )
}
