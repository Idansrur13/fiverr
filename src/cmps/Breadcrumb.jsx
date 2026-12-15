import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { Home } from 'lucide-react'

// fiverr.com's breadcrumb: a home icon, then the path. An item with `to` is a link; the last
// item without one is the current page.
export function Breadcrumb({ items, className = '' }) {
  return (
    <nav className={`breadcrumb ${className}`.trim()} aria-label="Breadcrumb">
      <Link to="/" aria-label="Home">
        <Home size={16} />
      </Link>
      {items.map(({ label, to }) => (
        <Fragment key={label}>
          <span className="breadcrumb-separator" aria-hidden="true">
            /
          </span>
          {to ? <Link to={to}>{label}</Link> : <span aria-current="page">{label}</span>}
        </Fragment>
      ))}
    </nav>
  )
}
