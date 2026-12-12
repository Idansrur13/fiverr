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

  it('counts the users who saved a gig', async () => {
    const uuid = '2f1c8e8a-1b1a-4c3e-9d5e-0a1b2c3d4e5f'
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue({ count: 2 })

    expect(await wishlistService.countSaves(uuid)).toBe(2)
    expect(getSpy).toHaveBeenCalledWith(`wishlist/${uuid}`, undefined)
    // A demo gig isn't in the DB, so there's no request and nobody saved it
    expect(await wishlistService.countSaves('g101')).toBe(0)
    expect(getSpy).toHaveBeenCalledTimes(1)
  })

  it('leaves the given user out of the saves count', async () => {
    const uuid = '2f1c8e8a-1b1a-4c3e-9d5e-0a1b2c3d4e5f'
    const getSpy = vi.spyOn(httpService, 'get').mockResolvedValue({ count: 1 })

    expect(await wishlistService.countSaves(uuid, 'user-1')).toBe(1)
    expect(getSpy).toHaveBeenCalledWith(`wishlist/${uuid}`, { excludeUserId: 'user-1' })
  })
})
