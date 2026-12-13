import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { HomeHero } from '../cmps/HomeHero'
import { BusinessEssentials } from '../cmps/BusinessEssentials'
import { CategoryShowcase } from '../cmps/CategoryShowcase'
import { FreelancerStories } from '../cmps/FreelancerStories'
import { AiExpertsBanner } from '../cmps/AiExpertsBanner'
import { HomeFaq } from '../cmps/HomeFaq'
import { FindTalent } from '../cmps/FindTalent'
import { WelcomeBack } from '../cmps/WelcomeBack'
import { GigCarousel } from '../cmps/GigCarousel'
import { GigPreview } from '../cmps/GigPreview'
import { gigService } from '../services/gig.service'
import { recentlyViewedService } from '../services/recently-viewed.service'

const MAY_LIKE_COUNT = 8

export function HomePage() {
  const user = useSelector((storeState) => storeState.userModule.user)
  const isAuthChecked = useSelector((storeState) => storeState.userModule.isAuthChecked)

  return (
    <section className="home-page full main-layout">
      {isAuthChecked && (user ? <LoggedInTop user={user} /> : <HomeHero />)}
      <BusinessEssentials />
      <CategoryShowcase />
      <FreelancerStories />
      <AiExpertsBanner />
      <HomeFaq />
      <FindTalent />
    </section>
  )
}

// A logged in user (#148): Welcome back, the gigs they looked at, and gigs they may like
function LoggedInTop({ user }) {
  const [recentGigs] = useState(() => recentlyViewedService.query(user.id))
  const [mayLikeGigs, setMayLikeGigs] = useState([])

  // From the category they looked at most, without what's already in Recently viewed.
  // With no views, the recommended gigs.
  useEffect(() => {
    let ignore = false
    const category = getMostViewedCategory(recentGigs)
    const viewedIds = new Set(recentGigs.map((gig) => gig.id))
    gigService
      .queryPage(category ? { category } : {})
      .then(({ gigs }) => {
        if (ignore) return
        setMayLikeGigs(gigs.filter((gig) => !viewedIds.has(gig.id)).slice(0, MAY_LIKE_COUNT))
      })
      .catch(() => {
        if (!ignore) setMayLikeGigs([])
      })
    return () => {
      ignore = true
    }
  }, [recentGigs])

  return (
    <>
      <WelcomeBack user={user} />
      {recentGigs.length > 0 && (
        <GigRow title="Recently viewed & more" gigs={recentGigs} itemsLabel="recently viewed" />
      )}
      {mayLikeGigs.length > 0 && (
        <GigRow title="Gigs you may like" gigs={mayLikeGigs} itemsLabel="gigs you may like" />
      )}
    </>
  )
}

function GigRow({ title, gigs, itemsLabel }) {
  return (
    <section className="home-gig-row" aria-label={title}>
      <h2>{title}</h2>
      <GigCarousel
        className="home-gig-carousel"
        items={gigs}
        getKey={(gig) => gig.id}
        itemsLabel={itemsLabel}
        renderItem={(gig) => <GigPreview gig={gig} />}
      />
    </section>
  )
}

function getMostViewedCategory(gigs) {
  const counts = new Map()
  gigs.forEach(({ category }) => {
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
  })
  // Ties go to the category viewed most recently (the list is newest first)
  let best = null
  counts.forEach((count, category) => {
    if (!best || count > counts.get(best)) best = category
  })
  return best
}
