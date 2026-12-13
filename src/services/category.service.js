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

// The home page's All categories grid (#200): each category's subcategories with an image.
// Static data, like Fiverr's showcase. The images are picsum photos with a fixed seed (like the
// demo gigs), in a few heights for the masonry grid; they can be swapped here in one place.
const SUBCATEGORY_IMG_BASE = 'https://picsum.photos/seed'
const SUBCATEGORY_IMG_WIDTH = 400
const SUBCATEGORY_IMG_HEIGHTS = [300, 420, 360, 260]

const SUBCATEGORY_NAMES = {
  'graphics-design': [
    'Logo Design',
    'Brand Style Guides',
    'Business Cards & Stationery',
    'Illustration',
    'Social Media Design',
    'Packaging & Label Design',
    'Flyer Design',
    'Book Design',
  ],
  'programming-tech': [
    'Website Development',
    'WordPress',
    'Mobile Apps',
    'E-Commerce Development',
    'Software Development',
    'Web Applications',
    'Bug Fixes',
    'Cloud & DevOps',
  ],
  'digital-marketing': [
    'Search Engine Optimization',
    'Social Media Marketing',
    'Search Engine Marketing',
    'Email Marketing',
    'Content Marketing',
    'Video Marketing',
    'Influencer Marketing',
    'Marketing Strategy',
  ],
  'video-animation': [
    'Video Editing',
    'Animated Explainers',
    'Logo Animation',
    'Short Video Ads',
    'Social Media Videos',
    '3D Product Animation',
    'Subtitles & Captions',
    'Event Videos',
  ],
  'writing-translation': [
    'Articles & Blog Posts',
    'Translation',
    'Proofreading & Editing',
    'Website Content',
    'Resume Writing',
    'Product Descriptions',
    'Book & eBook Writing',
    'Copywriting',
  ],
  'music-audio': [
    'Voice Over',
    'Mixing & Mastering',
    'Podcast Production',
    'Music Production',
    'Songwriters',
    'Beat Making',
    'Audio Editing',
    'Jingles & Intros',
  ],
  business: [
    'Business Plans',
    'Virtual Assistant',
    'Market Research',
    'Presentations',
    'Financial Consulting',
    'Legal Consulting',
    'CRM Management',
    'Project Management',
  ],
  'ai-services': [
    'AI Chatbots',
    'AI Art',
    'AI Automation',
    'Prompt Engineering',
    'AI Agents',
    'AI Content Editing',
    'AI Video',
    'AI Consulting',
  ],
}

export const categoryService = {
  getCategories,
  getCategory,
  getCategoryName,
  getCategoryUrl,
  getSubcategories,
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

// A category's subcategories as { name, imgUrl, imgWidth, imgHeight }, or [] for an unknown slug
function getSubcategories(slug) {
  return (SUBCATEGORY_NAMES[slug] ?? []).map((name, idx) => {
    const imgHeight = SUBCATEGORY_IMG_HEIGHTS[idx % SUBCATEGORY_IMG_HEIGHTS.length]
    const seed = `${slug}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    return {
      name,
      imgUrl: `${SUBCATEGORY_IMG_BASE}/${seed}/${SUBCATEGORY_IMG_WIDTH}/${imgHeight}`,
      imgWidth: SUBCATEGORY_IMG_WIDTH,
      imgHeight,
    }
  })
}
