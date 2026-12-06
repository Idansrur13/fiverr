export const SELLER_GIG_INCLUDE = {
  category: { select: { slug: true } },
  packages: {
    orderBy: { tier: 'asc' },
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
  orders: { where: { status: 'CANCELLED' }, select: { id: true } },
  _count: { select: { orders: true } },
}

export function toSellerGig(gig) {
  const packages = gig.packages.map((pkg) => ({ ...pkg, price: Number(pkg.price) }))
  const basicPackage = packages.find((pkg) => pkg.tier === 'BASIC')

  return {
    id: gig.id,
    title: gig.title,
    description: gig.description,
    category: gig.category.slug,
    tags: gig.tags,
    images: gig.images,
    status: gig.status,
    price: basicPackage?.price ?? null,
    daysToMake: basicPackage?.daysToMake ?? null,
    packages,
    ordersCount: gig._count.orders,
    cancelledCount: gig.orders?.length ?? 0,
    createdAt: gig.createdAt,
    updatedAt: gig.updatedAt,
  }
}
