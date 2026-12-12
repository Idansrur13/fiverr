import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Home, Search } from 'lucide-react'
import { CategoryHero } from '../cmps/CategoryHero'
import { GigList } from '../cmps/GigList'
import { GigListSkeleton } from '../cmps/GigListSkeleton'
import { NotFoundPage } from './NotFoundPage'
import { categoryService } from '../services/category.service'
import { gigService } from '../services/gig.service'
import { utilService } from '../services/util.service'

const TOP_GIGS_COUNT = 8

// A main category's landing page, like fiverr.com/categories/<slug> (#147): a banner, the
// popular searches in the category, and its best selling gigs, before Explore's results
export function CategoryPage() {
  const { slug } = useParams()
  const category = categoryService.getCategory(slug)
  // The result remembers which slug it's for, so a new category shows the skeleton by itself
  const [result, setResult] = useState({ slug: null, gigs: [], hasError: false })

  useEffect(() => {
    if (!category) return
    let ignore = false
    gigService
      .queryPage({ category: slug, sortBy: 'best-selling' })
      .then(({ gigs }) => {
        if (!ignore) setResult({ slug, gigs: gigs.slice(0, TOP_GIGS_COUNT), hasError: false })
      })
      .catch(() => {
        if (!ignore) setResult({ slug, gigs: [], hasError: true })
      })
    return () => {
      ignore = true
    }
  }, [slug, category])

  // The tab shows the category's name
  useEffect(() => {
    if (!category) return
    const prevTitle = document.title
    document.title = category.name
    return () => {
      document.title = prevTitle
    }
  }, [category])

  if (!category) return <NotFoundPage />

  const isLoading = result.slug !== slug
  const exploreUrl = utilService.getExploreUrl({ category: slug })

  return (
    <section className="category-page">
      <nav className="category-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/" aria-label="Home">
          <Home size={16} />
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{category.name}</span>
      </nav>

      <CategoryHero category={category} />

      <section className="category-popular" aria-labelledby="category-popular-title">
        <h2 id="category-popular-title">Most popular in {category.name}</h2>
        <ul>
          {category.popularSearches.map((search) => (
            <li key={search}>
              <Link to={utilService.getExploreUrl({ category: slug, txt: search })}>
                <Search size={18} aria-hidden="true" />
                <span>{search}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="category-top-gigs" aria-labelledby="category-top-gigs-title">
        <div className="category-top-gigs-header">
          <h2 id="category-top-gigs-title">Best selling in {category.name}</h2>
          <Link to={exploreUrl} className="category-see-all">
            See all
          </Link>
        </div>
        {isLoading && <GigListSkeleton />}
        {!isLoading && result.hasError && (
          <p className="category-status error" role="alert">
            Couldn't load the gigs. <Link to={exploreUrl}>See all {category.name} services</Link>
          </p>
        )}
        {!isLoading && !result.hasError && <GigList gigs={result.gigs} />}
      </section>
    </section>
  )
}
