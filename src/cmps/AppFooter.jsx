import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Globe } from 'lucide-react'
import { categoryService } from '../services/category.service'
import { utilService } from '../services/util.service'
import { AppLogo } from './AppLogo'
import { SocialIcon } from './SocialIcon'

const MOBILE_QUERY = '(max-width: 599px)'
const SOCIAL_NETWORKS = ['TikTok', 'Instagram', 'Facebook', 'Pinterest', 'X']

// A link without `to` is a page that doesn't exist yet, so it shows as plain text
const COLUMNS = [
  {
    id: 'categories',
    title: 'Categories',
    links: categoryService.getCategories().map(({ name, slug }) => ({
      label: name,
      to: utilService.getExploreUrl({ category: slug }),
    })),
  },
  {
    id: 'clients',
    title: 'For Clients',
    links: [
      { label: 'How makerr Works' },
      { label: 'Explore', to: '/explore' },
      { label: 'My orders', to: '/orders' },
      { label: 'Customer Success Stories' },
      { label: 'Quality Guide' },
    ],
  },
  {
    id: 'freelancers',
    title: 'For Freelancers',
    links: [
      { label: 'Become a makerr Freelancer', to: '/seller/dashboard' },
      { label: 'My gigs', to: '/seller/gigs' },
      { label: 'Community Hub' },
      { label: 'Forum' },
      { label: 'Events' },
    ],
  },
  {
    id: 'business',
    title: 'Business Solutions',
    links: [
      { label: 'makerr Pro' },
      { label: 'Project Management Service' },
      { label: 'Expert Sourcing Service' },
      { label: 'makerr Logo Maker' },
      { label: 'Contact Sales' },
    ],
  },
  {
    id: 'company',
    title: 'Company',
    links: [
      { label: 'About makerr' },
      { label: 'Help Center' },
      { label: 'Trust & Safety' },
      { label: 'Social Impact' },
      { label: 'Careers' },
      { label: 'Terms of Service' },
      { label: 'Privacy Policy' },
      { label: 'Partnerships' },
      { label: 'Affiliates' },
      { label: 'Invite a Friend' },
      { label: 'Press & News' },
    ],
  },
]

function getIsMobile() {
  return Boolean(window.matchMedia?.(MOBILE_QUERY).matches)
}

export function AppFooter() {
  const [isMobile, setIsMobile] = useState(getIsMobile)
  const [openColumnIds, setOpenColumnIds] = useState([])

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(MOBILE_QUERY)
    if (!mediaQuery?.addEventListener) return
    const onChange = (ev) => setIsMobile(ev.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  function onToggleColumn(columnId) {
    setOpenColumnIds((prevIds) =>
      prevIds.includes(columnId) ? prevIds.filter((id) => id !== columnId) : [...prevIds, columnId],
    )
  }

  return (
    <footer className="app-footer full main-layout">
      <div className="footer-columns">
        {COLUMNS.map(({ id, title, links }) => {
          const isOpen = openColumnIds.includes(id)
          const listId = `footer-${id}`
          return (
            <section key={id} className="footer-column">
              <h3 className="footer-column-title">
                {isMobile ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={listId}
                    onClick={() => onToggleColumn(id)}
                  >
                    {title}
                    <ChevronDown size={18} aria-hidden="true" />
                  </button>
                ) : (
                  title
                )}
              </h3>
              <ul id={listId} hidden={isMobile && !isOpen}>
                {links.map(({ label, to }) => (
                  <li key={label}>{to ? <Link to={to}>{label}</Link> : <span>{label}</span>}</li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <div className="footer-bottom">
        <div className="footer-brand">
          <AppLogo />
          <p className="footer-copyright">© makerr International Ltd. {new Date().getFullYear()}</p>
        </div>
        <div className="footer-settings">
          <ul className="footer-social" aria-label="Social media">
            {SOCIAL_NETWORKS.map((name) => (
              <li key={name}>
                <span className="footer-social-icon" role="img" aria-label={`makerr on ${name}`}>
                  <SocialIcon name={name} />
                </span>
              </li>
            ))}
          </ul>
          <span className="footer-dot" aria-hidden="true" />
          <div className="footer-locale">
            <button type="button">
              <Globe size={16} aria-hidden="true" />
              English
            </button>
            <button type="button">$ USD</button>
          </div>
        </div>
      </div>
    </footer>
  )
}
