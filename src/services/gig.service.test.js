import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { gigService } from './gig.service'
import { httpService } from './http.service'
import demoGigs from '../data/gigs.json'

const testGigs = [
  {
    id: 'g1',
    title: 'I will design a modern minimalist logo',
    price: 50,
    daysToMake: 2,
    category: 'graphics-design',
  },
  {
    id: 'g2',
    title: 'I will build a responsive React website',
    price: 300,
    daysToMake: 7,
    category: 'programming-tech',
  },
  {
    id: 'g3',
    title: 'I will write SEO blog posts',
    price: 30,
    daysToMake: 3,
    category: 'writing-translation',
  },
  {
    id: 'g4',
    title: 'I will create a Logo animation',
    price: 120,
    daysToMake: 5,
    category: 'video-animation',
  },
]

function ids(gigs) {
  return gigs.map((gig) => gig.id).sort()
}

describe('gigService', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('loads demo gigs on first query when storage is empty', async () => {
    const gigs = await gigService.query()
    expect(gigs).toHaveLength(demoGigs.length)
    expect(JSON.parse(localStorage.getItem('gigDB'))).toHaveLength(demoGigs.length)
  })

  describe('with stored gigs', () => {
    beforeEach(() => {
      localStorage.setItem('gigDB', JSON.stringify(testGigs))
    })

    it('filters gigs by txt, case insensitive', async () => {
      const gigs = await gigService.query({ txt: 'LOGO' })
      expect(ids(gigs)).toEqual(['g1', 'g4'])
    })

    it('filters gigs by category', async () => {
      const gigs = await gigService.query({ category: 'programming-tech' })
      expect(ids(gigs)).toEqual(['g2'])
    })

    it('filters gigs by min and max price', async () => {
      const gigs = await gigService.query({ minPrice: 40, maxPrice: '150' })
      expect(ids(gigs)).toEqual(['g1', 'g4'])
    })

    it('filters gigs by max delivery days', async () => {
      const gigs = await gigService.query({ daysToMake: 3 })
      expect(ids(gigs)).toEqual(['g1', 'g3'])
    })

    it('returns all gigs for the default filter', async () => {
      const gigs = await gigService.query(gigService.getDefaultFilter())
      expect(ids(gigs)).toEqual(['g1', 'g2', 'g3', 'g4'])
    })

    it('getById returns the matching gig', async () => {
      const gig = await gigService.getById('g2')
      expect(gig).toEqual({ ...testGigs[1], rating: null, reviewsCount: 0 })
    })

    it('getById rejects for an unknown id', async () => {
      await expect(gigService.getById('no-such-id')).rejects.toThrow()
    })
  })

  describe('seller gigs API', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('querySellerGigs loads the gigs of the logged in seller', async () => {
      const sellerGigs = [{ id: 'gig-1', title: 'I will design your logo', status: 'ACTIVE' }]
      const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue(sellerGigs)

      expect(await gigService.querySellerGigs()).toEqual(sellerGigs)
      await gigService.querySellerGigs({ status: 'DRAFT' })

      expect(getSpy).toHaveBeenNthCalledWith(1, 'seller/gigs', undefined)
      expect(getSpy).toHaveBeenNthCalledWith(2, 'seller/gigs', { status: 'DRAFT' })
    })

    it('save creates a new gig with POST /api/gigs', async () => {
      const gig = { ...gigService.getEmptyGig(), title: 'I will draw your portrait' }
      const postSpy = vi.spyOn(httpService, 'post').mockResolvedValue({ ...gig, id: 'gig-1' })

      const savedGig = await gigService.save(gig)

      expect(postSpy).toHaveBeenCalledWith('gigs', gig)
      expect(savedGig.id).toBe('gig-1')
    })

    it('save updates an existing gig with PUT /api/gigs/:id', async () => {
      const gig = { ...gigService.getEmptyGig(), id: 'gig-1', title: 'I will draw your portrait' }
      const putSpy = vi.spyOn(httpService, 'put').mockResolvedValue(gig)

      expect(await gigService.save(gig)).toEqual(gig)
      expect(putSpy).toHaveBeenCalledWith('gigs/gig-1', gig)
    })

    it('remove deletes the gig with DELETE /api/gigs/:id', async () => {
      const deleteSpy = vi.spyOn(httpService, 'delete').mockResolvedValue({ id: 'gig-1' })

      await gigService.remove('gig-1')

      expect(deleteSpy).toHaveBeenCalledWith('gigs/gig-1')
    })
  })

  describe('Explore API', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('queries GET /api/gigs with the filter and without empty values', async () => {
      const gigsPage = { gigs: [], total: 0, page: 1, pageCount: 0 }
      const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue(gigsPage)

      const result = await gigService.queryPage({
        ...gigService.getDefaultFilter(),
        txt: ' logo ',
        category: 'graphics-design',
        maxPrice: '100',
        sortBy: 'newest',
        page: '2',
      })

      expect(result).toEqual(gigsPage)
      expect(getSpy).toHaveBeenCalledWith('gigs', {
        txt: 'logo',
        category: 'graphics-design',
        maxPrice: '100',
        sortBy: 'newest',
        page: '2',
      })
    })

    it('loads the budget ranges without the price, the page and the sort', async () => {
      const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue({ lowMax: 80, highMin: 220 })

      await gigService.getPriceRanges({
        txt: 'logo',
        category: '',
        daysToMake: '3',
        minPrice: '10',
        maxPrice: '50',
        sortBy: 'newest',
        page: '2',
      })

      expect(getSpy).toHaveBeenCalledWith('gigs/price-ranges', { txt: 'logo', daysToMake: '3' })
    })

    it('loads a db gig from GET /api/gigs/:id and a demo gig from the demo data', async () => {
      const uuid = '2f1c8e8a-1b1a-4c3e-9d5e-0a1b2c3d4e5f'
      const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue({ id: uuid })

      expect(await gigService.getById(uuid)).toEqual({ id: uuid })
      expect(getSpy).toHaveBeenCalledWith(`gigs/${uuid}`)

      const demoGig = await gigService.getById(demoGigs[0].id)
      expect(demoGig.title).toBe(demoGigs[0].title)
      expect(getSpy).toHaveBeenCalledTimes(1)
    })
  })
})
