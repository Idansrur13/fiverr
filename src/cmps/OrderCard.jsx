import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { userService } from '../services/user.service'
import { findPackage } from '../services/package.service'
import { PackageSelector } from './PackageSelector'
import { OrderOptionsDrawer } from './OrderOptionsDrawer'

export function OrderCard({
  gig,
  selectedIdx,
  selectedPackageTier,
  onPackageSelect,
  cardRef,
}) {
  const continueButtonRef = useRef(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  if (!gig) return null

  const packages = Array.isArray(gig.packages) ? gig.packages : []
  const requestedPackage = findPackage(
    packages,
    selectedPackageTier || searchParams.get('package'),
  )
  const requestedIdx = requestedPackage ? packages.indexOf(requestedPackage) : 0
  const activeIdx =
    Number.isInteger(selectedIdx) && selectedIdx >= 0 && selectedIdx < packages.length
      ? selectedIdx
      : requestedIdx
  const activePkg = packages.length > 0 ? packages[activeIdx] : gig
  const buyer = userService.getLoggedinUser()
  const isOwnGig = buyer?.id && buyer.id === gig.owner?.id

  function handlePackageSelect(idx) {
    const tier = packages[idx]?.tier
    if (!tier) return

    if (onPackageSelect) {
      onPackageSelect(tier)
      return
    }

    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('package', tier)
    setSearchParams(nextParams, { replace: true })
  }

  function handleOpenDrawer() {
    if (isOwnGig) return
    setIsDrawerOpen(true)
  }

  function handleContinueFromDrawer({ quantity, extraIds = [] }) {
    setIsDrawerOpen(false)
    const params = new URLSearchParams()
    if (packages.length > 0 && activePkg?.tier) params.set('package', activePkg.tier)
    params.set('quantity', String(quantity))
    if (extraIds.length > 0) params.set('extras', extraIds.join(','))

    const query = params.toString()
    navigate(`/checkout/${gig.id}${query ? `?${query}` : ''}`, {
      state: { packageId: packages.length > 0 ? activePkg.id : undefined },
    })
  }

  return (
    <div className="order-card" ref={cardRef}>
      <PackageSelector
        packages={packages}
        selectedIdx={activeIdx}
        onSelect={handlePackageSelect}
      />
      {packages.length === 0 && (
        <div className="order-card-gig-details">
          <strong>${Number(activePkg.price ?? 0)}</strong>
          <p>{activePkg.daysToMake}-day delivery</p>
        </div>
      )}

      {isOwnGig && <p className="order-card-note">You can&apos;t order your own gig</p>}
      <button
        ref={continueButtonRef}
        type="button"
        className="order-card-continue-btn"
        onClick={handleOpenDrawer}
        disabled={isOwnGig}
      >
        Continue
      </button>

      {isDrawerOpen && (
        <OrderOptionsDrawer
          gig={gig}
          pkg={packages.length > 0 ? activePkg : null}
          openerRef={continueButtonRef}
          onClose={() => setIsDrawerOpen(false)}
          onContinue={handleContinueFromDrawer}
        />
      )}
    </div>
  )
}
