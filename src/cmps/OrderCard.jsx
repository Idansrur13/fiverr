import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { userService } from '../services/user.service'
import { findPackage } from '../services/package.service'
import { PackageSelector } from './PackageSelector'
import { OrderOptionsDrawer } from './OrderOptionsDrawer'

export function OrderCard({ gig, selectedPackageTier, onPackageSelect, cardRef }) {
  const continueButtonRef = useRef(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  if (!gig) return null

  const buyer = userService.getLoggedinUser()
  const isOwnGig = buyer.id === gig.owner?.id
  const packages = gig.packages || []
  const selectedPkg =
    findPackage(packages, selectedPackageTier || searchParams.get('package')) || packages[0] || null
  const shownPackages = packages.length
    ? packages
    : [{ price: gig.price, daysToMake: gig.daysToMake }]
  const selectedIdx = selectedPkg ? packages.indexOf(selectedPkg) : 0

  function onSelectPackage(idx) {
    if (onPackageSelect) {
      onPackageSelect(packages[idx].tier)
      return
    }

    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('package', packages[idx].tier)
    setSearchParams(nextParams, { replace: true })
  }

  function handleOpenDrawer() {
    if (isOwnGig) return
    setIsDrawerOpen(true)
  }

  function handleContinueFromDrawer({ quantity, extraIds = [] }) {
    setIsDrawerOpen(false)
    const params = new URLSearchParams()
    if (selectedPkg) params.set('package', selectedPkg.tier)
    params.set('quantity', String(quantity))
    if (extraIds.length > 0) params.set('extras', extraIds.join(','))
    navigate(`/checkout/${gig.id}?${params}`, { state: { packageId: selectedPkg?.id } })
  }

  return (
    <div className="order-card" ref={cardRef}>
      <PackageSelector
        packages={shownPackages}
        selectedIdx={selectedIdx}
        onSelect={onSelectPackage}
      />

      {isOwnGig && <p className="order-card-note">You can&apos;t order your own gig</p>}
      <button
        type="button"
        className="order-card-continue-btn"
        ref={continueButtonRef}
        onClick={handleOpenDrawer}
        disabled={isOwnGig}
      >
        <span>Continue</span>
        <ArrowRight size={18} />
      </button>

      {isDrawerOpen && (
        <OrderOptionsDrawer
          gig={gig}
          pkg={selectedPkg}
          openerRef={continueButtonRef}
          onClose={() => setIsDrawerOpen(false)}
          onContinue={handleContinueFromDrawer}
        />
      )}
    </div>
  )
}
