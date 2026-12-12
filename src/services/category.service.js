// The main categories. Each has a tagline and its popular searches for the category page
// (#147). Every popular search finds at least one demo gig in its category (tested).
const CATEGORIES = [
  {
    name: 'Graphics & Design',
    slug: 'graphics-design',
    tagline: 'Designs to make you stand out.',
    popularSearches: ['logo', 'brand identity', 'social media', 'business card', 'packaging'],
  },
  {
    name: 'Programming & Tech',
    slug: 'programming-tech',
    tagline: 'You think it. A programmer develops it.',
    popularSearches: ['website', 'wordpress', 'mobile app', 'shopify', 'python'],
  },
  {
    name: 'Digital Marketing',
    slug: 'digital-marketing',
    tagline: 'Build your brand. Grow your business.',
    popularSearches: ['seo', 'google ads', 'instagram', 'email marketing', 'tiktok'],
  },
  {
    name: 'Video & Animation',
    slug: 'video-animation',
    tagline: 'Bring your story to life with creative videos.',
    popularSearches: ['edit', 'explainer', 'animation', 'youtube', 'wedding'],
  },
  {
    name: 'Writing & Translation',
    slug: 'writing-translation',
    tagline: 'Get your words across, in any language.',
    popularSearches: ['blog posts', 'translate', 'proofread', 'resume', 'ebook'],
  },
  {
    name: 'Music & Audio',
    slug: 'music-audio',
    tagline: "Don't miss a beat. Bring your sound to life.",
    popularSearches: ['voice over', 'mix and master', 'podcast', 'beat', 'song lyrics'],
  },
  {
    name: 'Business',
    slug: 'business',
    tagline: 'Take your business to the next level.',
    popularSearches: ['business plan', 'virtual assistant', 'pitch deck', 'market research'],
  },
  {
    name: 'AI Services',
    slug: 'ai-services',
    tagline: 'Build your business with AI.',
    popularSearches: ['chatbot', 'art', 'automate', 'prompts', 'ai agent'],
  },
]

export const categoryService = {
  getCategories,
  getCategory,
  getCategoryName,
  getCategoryUrl,
}

function getCategories() {
  return CATEGORIES
}

// One category by its slug, or null for an unknown slug
function getCategory(slug) {
  return CATEGORIES.find((category) => category.slug === slug) ?? null
}

function getCategoryName(slug) {
  return getCategory(slug)?.name || slug
}

// A main category's landing page (#147)
function getCategoryUrl(slug) {
  return `/categories/${slug}`
}
