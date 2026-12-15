// The category page's banner (#147): the name and the tagline on a dark gradient of its own
export function CategoryHero({ category }) {
  return (
    <section className={`category-hero category-hero-${category.slug}`}>
      <h1>{category.name}</h1>
      <p>{category.tagline}</p>
    </section>
  )
}
