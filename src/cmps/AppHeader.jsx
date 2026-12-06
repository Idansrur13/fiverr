import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Bell, Globe, Heart, Mail, Menu } from 'lucide-react'
import { AppLogo } from './AppLogo'
import { openLoginModal } from '../store/user.actions'
import { UserMenu } from './UserMenu'
import { OrdersDropdown } from './OrdersDropdown'
import { HeaderIconButton } from './HeaderIconButton'
import { SearchBar } from './SearchBar'
import { CategoryBar } from './CategoryBar'
import { MobileMenu } from './MobileMenu'
import { useScrollPast } from '../customHooks/useScrollPast'
import { useMediaQuery } from '../customHooks/useMediaQuery'

const SHOW_SEARCH_SCROLL_Y = 150
const COMPACT_SEARCH_QUERY = '(max-width: 899px)'
const CATEGORY_BAR_PATHS = ['/', '/explore']

export function AppHeader() {
  const { pathname } = useLocation()
  const filterTxt = useSelector((storeState) => storeState.gigModule.filterBy.txt)
  const isHomePage = pathname === '/'
  const isScrolledPast = useScrollPast(SHOW_SEARCH_SCROLL_Y)
  const isSearchShown = !isHomePage || isScrolledPast
  const isCategoryBarShown = CATEGORY_BAR_PATHS.includes(pathname)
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
  ]
    .filter(Boolean)
    .join(' ')

  const closeMenu = useCallback(({ returnFocus = false } = {}) => {
    setIsMenuOpen(false)
    if (returnFocus) menuBtnRef.current?.focus()
  }, [])

  const isLoggedIn = useSelector((storeState) => Boolean(storeState.userModule.user))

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
              {/* Soli fills the panel with order updates in #156 */}
              <HeaderIconButton icon={Bell} label="Notifications">
                <h2 className="header-notifications-title">Notifications</h2>
                <p className="header-notifications-empty">No notifications yet</p>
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
      {isMenuOpen && (
        <MobileMenu onClose={closeMenu} isLoggedIn={isLoggedIn} onOpenLogin={openLoginModal} />
      )}
    </header>
  )
}
