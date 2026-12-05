import { ChevronLeft, ChevronRight } from 'lucide-react'

// Like fiverr.com: plain page numbers, the current one underlined, and round arrows
export function Pagination({ page, pageCount, onChangePage }) {
  if (pageCount <= 1) return null

  const pages = Array.from({ length: pageCount }, (_, idx) => idx + 1)

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        className="pagination-step"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onChangePage(page - 1)}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <ul>
        {pages.map((pageNum) => (
          <li key={pageNum}>
            <button
              type="button"
              className={`pagination-page ${pageNum === page ? 'current' : ''}`}
              aria-current={pageNum === page ? 'page' : undefined}
              onClick={() => onChangePage(pageNum)}
            >
              {pageNum}
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="pagination-step"
        aria-label="Next page"
        disabled={page >= pageCount}
        onClick={() => onChangePage(page + 1)}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </nav>
  )
}
