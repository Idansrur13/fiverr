import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="not-found-page">
      <h1 className="page-title">Page not found</h1>
      <Link to="/">Back to home</Link>
    </section>
  )
}
