import { describe, it, expect, afterEach, vi } from 'vitest'
import { wishlistService } from './wishlist.service'
import { httpService } from './http.service'

describe('wishlistService', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('adds a gig to the wishlist', async () => {
    const postSpy = vi.spyOn(httpService, 'post').mockResolvedValue({ gigId: 'gig-1' })

    await wishlistService.add('gig-1')

    expect(postSpy).toHaveBeenCalledWith('wishlist', { gigId: 'gig-1' })
  })

  it('removes a gig from the wishlist', async () => {
    const deleteSpy = vi.spyOn(httpService, 'delete').mockResolvedValue({ gigId: 'gig-1' })

    await wishlistService.remove('gig-1')

    expect(deleteSpy).toHaveBeenCalledWith('wishlist/gig-1')
  })

  it('loads the saved ids for the hearts and the saved gigs for the page', async () => {
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue([])

    await wishlistService.query()
    await wishlistService.queryGigs()

    expect(getSpy).toHaveBeenNthCalledWith(1, 'wishlist', { ids: 1 })
    expect(getSpy).toHaveBeenNthCalledWith(2, 'wishlist')
  })
})
