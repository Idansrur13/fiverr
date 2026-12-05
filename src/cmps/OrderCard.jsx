import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { userService } from '../services/user.service'
import { findPackage } from '../services/package.service'
import { PackageSelector } from './PackageSelector'
import { OrderOptionsDrawer } from './OrderOptionsDrawer'

export function OrderCard({ gig, selectedPackageTier, onPackageSelect, cardRef }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const continueButtonRef = useRef(null)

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

  function handleContinue() {
    setIsDrawerOpen(true)
  }

  function handleDrawerContinue({ quantity, extraIds }) {
    const params = new URLSearchParams()
    if (selectedPkg) params.set('package', selectedPkg.tier || selectedPkg.id)
    params.set('quantity', String(quantity))
    if (extraIds.length) params.set('extras', extraIds.join(','))
    navigate(`/checkout/${gig.id}?${params.toString()}`, {
      state: { packageId: selectedPkg?.id },
    })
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
        ref={continueButtonRef}
        type="button"
        className="order-card-continue-btn"
        onClick={handleContinue}
        disabled={isOwnGig}
      >
        <span>Continue</span>
        <ArrowRight size={18} />
      </button>
      {isDrawerOpen && (
        <OrderOptionsDrawer
          gig={gig}
          pkg={selectedPkg}
          onClose={() => setIsDrawerOpen(false)}
          onContinue={handleDrawerContinue}
          openerRef={continueButtonRef}
        />
      )}
    </div>
  )
}
