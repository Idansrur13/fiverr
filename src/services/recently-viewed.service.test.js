import { describe, it, expect, beforeEach } from 'vitest'
import { recentlyViewedService } from './recently-viewed.service'
import demoGigs from '../data/gigs.json'

const ids = (gigs) => gigs.map((gig) => gig.id)

describe('recentlyViewedService', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('keeps the last 10 gigs, newest first', () => {
    const viewed = demoGigs.slice(0, 12)
    viewed.forEach((gig) => recentlyViewedService.add('u1', gig))

    const gigs = recentlyViewedService.query('u1')
    expect(ids(gigs)).toEqual(ids(viewed.slice(2)).reverse())
    // The card shape only
    expect(Object.keys(gigs[0]).sort()).toEqual(
      [
        'category',
        'daysToMake',
        'id',
        'images',
        'owner',
        'price',
        'rating',
        'reviewsCount',
        'title',
      ].sort(),
    )
  })

  it('keeps the rating and the reviews count of the gig', () => {
    recentlyViewedService.add('u1', { ...demoGigs[0], rating: 4.8, reviewsCount: 1234 })

    expect(recentlyViewedService.query('u1')[0]).toMatchObject({ rating: 4.8, reviewsCount: 1234 })
  })

  it('adds the rating to gigs saved with their reviews', () => {
    const oldEntry = { id: 'g1', title: 'Old', reviews: [{ rating: 5 }, { rating: 4 }] }
    localStorage.setItem('recently_viewed_u1', JSON.stringify([oldEntry]))

    expect(recentlyViewedService.query('u1')[0]).toMatchObject({ rating: 4.5, reviewsCount: 2 })
  })

  it('moves a gig viewed again to the top', () => {
    const [first, second, third] = demoGigs
    ;[first, second, third, first].forEach((gig) => recentlyViewedService.add('u1', gig))

    expect(ids(recentlyViewedService.query('u1'))).toEqual([first.id, third.id, second.id])
  })

  it('keeps a separate list for each user', () => {
    recentlyViewedService.add('u1', demoGigs[0])
    recentlyViewedService.add('u2', demoGigs[1])

    expect(ids(recentlyViewedService.query('u1'))).toEqual([demoGigs[0].id])
    expect(ids(recentlyViewedService.query('u2'))).toEqual([demoGigs[1].id])
    expect(recentlyViewedService.query('u3')).toEqual([])
  })
})
