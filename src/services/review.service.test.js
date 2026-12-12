import { beforeEach, describe, expect, it, vi } from 'vitest'
import { httpService } from './http.service'
import { reviewService } from './review.service'

describe('reviewService', () => {
  it('add sends the review of a database order to the api', async () => {
    const orderId = '44444444-4444-4444-8444-444444444444'
    const review = { id: 'review-1', orderId, rating: 5 }
    const post = vi.spyOn(httpService, 'post').mockResolvedValue(review)

    await expect(
      reviewService.add({ orderId, rating: 5, text: 'Great work, thanks!' }),
    ).resolves.toBe(review)
    expect(post).toHaveBeenCalledWith('reviews', {
      orderId,
      rating: 5,
      text: 'Great work, thanks!',
    })
    post.mockRestore()
  })

  it('getStats returns the average rating rounded to 1 decimal', () => {
    const reviews = [{ rating: 5 }, { rating: 4 }, { rating: 4 }]

    expect(reviewService.getStats(reviews).avg).toBe(4.3)
  })

  it('getStats counts reviews for each star from 5 to 1', () => {
    const reviews = [{ rating: 5 }, { rating: 5 }, { rating: 4 }, { rating: 2 }, { rating: 1 }]

    expect(reviewService.getStats(reviews).counts).toEqual({ 5: 2, 4: 1, 3: 0, 2: 1, 1: 1 })
  })

  it('addRating adds the rating and the reviews count to a gig', () => {
    const gig = { id: 'g1', reviews: [{ rating: 5 }, { rating: 4 }] }

    expect(reviewService.addRating(gig)).toEqual({ ...gig, rating: 4.5, reviewsCount: 2 })
    expect(reviewService.addRating({ id: 'g2' })).toEqual({
      id: 'g2',
      rating: null,
      reviewsCount: 0,
    })
  })

  it('addRating keeps the rating a gig already has', () => {
    const gig = { id: 'g1', rating: 4.8, reviewsCount: 1200 }

    expect(reviewService.addRating(gig)).toBe(gig)
  })

  it('getStats returns zeros for no reviews', () => {
    expect(reviewService.getStats([])).toEqual({
      avg: 0,
      total: 0,
      counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    })
  })

  describe('add', () => {
    const buyer = { id: 'u100', fullname: 'Guest Buyer', imgUrl: 'buyer.png' }
    const completedOrder = {
      id: 'order-1',
      gigId: 'gig-1',
      gig: { id: 'gig-1', title: 'Logo design' },
      buyer,
      buyerId: buyer.id,
      status: 'COMPLETED',
    }
    const oldReview = { id: 'r1', rating: 4, txt: 'Good work overall.' }

    function seed(order) {
      localStorage.setItem('orderDB', JSON.stringify([order]))
      localStorage.setItem('gigDB', JSON.stringify([{ id: 'gig-1', reviews: [oldReview] }]))
    }

    function load(key) {
      return JSON.parse(localStorage.getItem(key))
    }

    beforeEach(() => {
      localStorage.clear()
    })

    it('saves the review on the gig and on the order', async () => {
      seed(completedOrder)

      const review = await reviewService.add({
        orderId: 'order-1',
        rating: 5,
        text: 'Excellent work from start to finish.',
      })

      expect(review).toMatchObject({
        orderId: 'order-1',
        gigId: 'gig-1',
        reviewerId: 'u100',
        by: { id: 'u100', fullname: 'Guest Buyer', imgUrl: 'buyer.png' },
        rating: 5,
        txt: 'Excellent work from start to finish.',
      })
      expect(load('gigDB')[0].reviews).toEqual([review, oldReview])
      expect(load('orderDB')[0].review).toEqual(review)
    })

    it('rejects an order that is not completed', async () => {
      seed({ ...completedOrder, status: 'DELIVERED' })

      await expect(
        reviewService.add({ orderId: 'order-1', rating: 5, text: 'Excellent work overall.' }),
      ).rejects.toThrow('Only completed orders can be reviewed')
      expect(load('gigDB')[0].reviews).toEqual([oldReview])
    })

    it('rejects an order that was already reviewed', async () => {
      seed({ ...completedOrder, review: oldReview })

      await expect(
        reviewService.add({ orderId: 'order-1', rating: 5, text: 'Excellent work overall.' }),
      ).rejects.toThrow('This order has already been reviewed')
      expect(load('gigDB')[0].reviews).toEqual([oldReview])
    })
  })
})
