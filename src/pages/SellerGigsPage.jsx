import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Plus } from 'lucide-react'

import { SellerGigTable } from '../cmps/SellerGigTable'
import { loadSellerGigs, removeGig } from '../store/gig.actions'

const STATUS_TABS = [
  { status: 'ACTIVE', label: 'Active' },
  { status: 'DRAFT', label: 'Draft' },
  { status: 'PAUSED', label: 'Paused' },
]

export function SellerGigsPage() {
  const gigs = useSelector((state) => state.gigModule.gigs)
  const [selectedStatus, setSelectedStatus] = useState('ACTIVE')
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let isCancelled = false

    loadSellerGigs()
      .then(() => {
        if (!isCancelled) setHasLoaded(true)
      })
      .catch(() => {
        if (!isCancelled) setErrorMsg('Could not load your gigs, please try again')
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  async function onRemoveGig(gig) {
    if (!window.confirm(`Delete "${gig.title}"? This cannot be undone.`)) return

    try {
      setErrorMsg('')
      await removeGig(gig.id)
    } catch {
      setErrorMsg('Could not delete the gig, please try again')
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
        <h1>My Gigs</h1>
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

      {errorMsg && (
        <p className="seller-gigs-error" role="alert">
          {errorMsg}
        </p>
      )}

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
          <SellerGigTable gigs={visibleGigs} onRemoveGig={onRemoveGig} />
        ) : (
          <p className="panel-msg">No {selectedTab.label.toLowerCase()} gigs to show</p>
        )}
      </section>
    </section>
  )
}
