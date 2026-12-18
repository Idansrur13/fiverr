import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Bell, Globe, Heart, Mail, Menu } from 'lucide-react'
import { AppLogo } from './AppLogo'
import { openLoginModal } from '../store/user.actions'
import { UserMenu } from './UserMenu'
import { OrdersDropdown } from './OrdersDropdown'
import { HeaderIconButton } from './HeaderIconButton'
import { NotificationsPanel } from './NotificationsPanel'
import { SearchBar } from './SearchBar'
import { CategoryBar } from './CategoryBar'
import { MobileMenu } from './MobileMenu'
import { useScrollPast } from '../customHooks/useScrollPast'
import { useMediaQuery } from '../customHooks/useMediaQuery'

const SHOW_SEARCH_SCROLL_Y = 150
const COMPACT_SEARCH_QUERY = '(max-width: 899px)'
// The guest home's sections (#170). A link to a section that isn't on the page yet does nothing.
const HOME_SECTIONS = [
  { label: 'Business essentials', id: 'business-essentials' },
  { label: 'All categories', id: 'all-categories' },
  { label: 'Freelancer stories', id: 'freelancer-stories' },
  { label: 'AI experts', id: 'ai-experts' },
  { label: 'FAQ', id: 'faq' },
]

export function AppHeader() {
  const { pathname } = useLocation()
  const filterTxt = useSelector((storeState) => storeState.gigModule.filterBy.txt)
  const isHomePage = pathname === '/'
  const isScrolledPast = useScrollPast(SHOW_SEARCH_SCROLL_Y)
  const isSearchShown = !isHomePage || isScrolledPast
  const isLoggedIn = useSelector((storeState) => Boolean(storeState.userModule.user))
  const isAuthChecked = useSelector((storeState) => storeState.userModule.isAuthChecked)
  const unreadNotificationsCount = useSelector(
    (storeState) => storeState.notificationModule.unreadCount,
  )
  // Home: guests get the section links (the new home, #198), logged in users the categories
  const isHomeSectionsShown = isHomePage && isAuthChecked && !isLoggedIn
  const isCategoryBarShown = pathname === '/explore' || (isHomePage && isLoggedIn)
  const isCompactSearch = useMediaQuery(COMPACT_SEARCH_QUERY)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const headerRef = useRef(null)

  useEffect(() => {
    const header = headerRef.current
    if (!header || typeof ResizeObserver === 'undefined') return
    const rootStyle = document.documentElement.style
    const observer = new ResizeObserver(() => {
      rootStyle.setProperty('--app-header-height', `${header.offsetHeight}px`)
    })
    observer.observe(header)
    return () => {
      observer.disconnect()
      rootStyle.removeProperty('--app-header-height')
    }
  }, [])

  const headerClassName = [
    'app-header full main-layout',
    isHomePage && 'home-header',
    isHomePage && isScrolledPast && 'scrolled',
    isCategoryBarShown && 'with-categories',
    isHomeSectionsShown && 'with-sections',
  ]
    .filter(Boolean)
    .join(' ')

  const closeMenu = useCallback(({ returnFocus = false } = {}) => {
    setIsMenuOpen(false)
    if (returnFocus) menuBtnRef.current?.focus()
  }, [])

  return (
    <header className={headerClassName} ref={headerRef}>
      <div className="header-content">
        <button
          type="button"
          className="btn-menu"
          ref={menuBtnRef}
          aria-label="Open menu"
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen(true)}
        >
          <Menu size={20} />
        </button>
        <AppLogo />
        {isSearchShown && (
          <SearchBar key={filterTxt} placeholder={isCompactSearch ? 'Find services' : undefined} />
        )}
        <nav className="main-nav">
          <NavLink to="/seller/dashboard" className="nav-freelance">
            Freelance on makerr
          </NavLink>
          {isLoggedIn && (
            <div className="header-icons">
              {/* Order updates (#156): the count of the unread ones, and the list when opened */}
              <HeaderIconButton icon={Bell} label="Notifications" badge={unreadNotificationsCount}>
                {({ close }) => <NotificationsPanel onClose={close} />}
              </HeaderIconButton>
              {/* The unread count comes with #137 */}
              <HeaderIconButton icon={Mail} label="Messages" to="/inbox" />
              <HeaderIconButton icon={Heart} label="Lists" to="/wishlist" />
            </div>
          )}
          {isLoggedIn && <OrdersDropdown />}
          <button type="button" className="nav-lang">
            <Globe size={16} aria-hidden="true" />
            EN
          </button>
          <span className="nav-divider" aria-hidden="true" />
          <UserMenu onOpenLogin={openLoginModal} />
        </nav>
      </div>
      {isCategoryBarShown && <CategoryBar />}
      {isHomeSectionsShown && <HomeSectionLinks />}
      {isMenuOpen && (
        <MobileMenu onClose={closeMenu} isLoggedIn={isLoggedIn} onOpenLogin={openLoginModal} />
      )}
    </header>
  )
}

function HomeSectionLinks() {
  function onLinkClick(ev, id) {
    ev.preventDefault()
    const isReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    document.getElementById(id)?.scrollIntoView({ behavior: isReducedMotion ? 'auto' : 'smooth' })
  }

  return (
    <nav className="home-sections" aria-label="Page sections">
      <ul>
        {HOME_SECTIONS.map(({ label, id }) => (
          <li key={id}>
            <a href={`#${id}`} onClick={(ev) => onLinkClick(ev, id)}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
