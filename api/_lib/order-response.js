export const ORDER_INCLUDE = {
  buyer: { select: { id: true, fullname: true, imgUrl: true } },
  seller: { select: { id: true, fullname: true, imgUrl: true } },
  gig: { select: { id: true, title: true, images: true } },
  review: {
    include: {
      reviewer: {
        select: {
          id: true,
          fullname: true,
          imgUrl: true,
          country: true,
        },
      },
    },
  },
  package: {
    select: {
      id: true,
      tier: true,
      title: true,
      description: true,
      price: true,
      daysToMake: true,
      revisions: true,
      features: true,
    },
  },
  deliveries: { orderBy: { createdAt: 'desc' } },
}

export function toOrderResponse(order) {
  return {
    ...order,
    price: Number(order.price),
    serviceFee: Number(order.serviceFee),
    total: Number(order.total),
    buyer: order.buyer,
    seller: order.seller,
    gig: {
      id: order.gig.id,
      title: order.gig.title,
      imgUrl: order.gig.images[0] || '',
    },
    review: order.review ? toReviewResponse(order.review) : null,
    package: {
      ...order.package,
      price: Number(order.package.price),
    },
    deliveries: (order.deliveries || []).map((delivery) => ({
      ...delivery,
      files: delivery.files || [],
    })),
  }
}

function toReviewResponse(review) {
  return {
    id: review.id,
    orderId: review.orderId,
    gigId: review.gigId,
    reviewerId: review.reviewerId,
    by: review.reviewer,
    rating: review.rating,
    text: review.text,
    txt: review.text,
    createdAt: review.createdAt,
  }
}
