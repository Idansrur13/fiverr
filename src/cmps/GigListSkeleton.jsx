// Grey placeholder cards in the same grid as GigList, while Explore's page loads
const SKELETON_COUNT = 8

export function GigListSkeleton() {
  return (
    <ul className="gig-list gig-list-skeleton" aria-busy="true" aria-label="Loading services">
      {Array.from({ length: SKELETON_COUNT }, (_, idx) => (
        <li key={idx} className="gig-skeleton" aria-hidden="true">
          <div className="gig-skeleton-img" />
          <div className="gig-skeleton-line short" />
          <div className="gig-skeleton-line" />
          <div className="gig-skeleton-line" />
          <div className="gig-skeleton-line price" />
        </li>
      ))}
    </ul>
  )
}
