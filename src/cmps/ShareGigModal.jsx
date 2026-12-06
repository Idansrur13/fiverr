import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Link2, X } from 'lucide-react'
import { SocialIcon } from './SocialIcon'

const COPIED_RESET_MS = 2000

function getShareOptions(url, title) {
  const encodedUrl = encodeURIComponent(url)
  const encodedTitle = encodeURIComponent(title)
  return [
    {
      name: 'Facebook',
      icon: 'FacebookF',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      name: 'LinkedIn',
      icon: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      name: 'X',
      icon: 'X',
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    },
    {
      name: 'WhatsApp',
      icon: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
    },
  ]
}

export function ShareGigModal({ gig, onClose }) {
  const [isCopied, setIsCopied] = useState(false)
  const panelRef = useRef(null)
  const closeBtnRef = useRef(null)
  const url = `${window.location.origin}/gig/${gig.id}`
  const shareOptions = getShareOptions(url, gig.title)

  useEffect(() => {
    closeBtnRef.current?.focus()

    function onKeyDown(ev) {
      if (ev.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    if (!isCopied) return
    const timeoutId = setTimeout(() => setIsCopied(false), COPIED_RESET_MS)
    return () => clearTimeout(timeoutId)
  }, [isCopied])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setIsCopied(true)
    } catch {
      setIsCopied(false)
    }
  }

  function onBackdropMouseDown(ev) {
    if (!panelRef.current?.contains(ev.target)) onClose()
  }

  return createPortal(
    <div className="share-gig-backdrop" onMouseDown={onBackdropMouseDown}>
      <div
        className="share-gig-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-gig-title"
        ref={panelRef}
      >
        <button
          type="button"
          className="share-gig-close"
          aria-label="Close"
          ref={closeBtnRef}
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
        <h2 id="share-gig-title">Share This Gig</h2>
        <p className="share-gig-subtitle">Spread the word about this Gig on makerr</p>
        <ul className="share-gig-options">
          {shareOptions.map(({ name, icon, href }) => (
            <li key={name}>
              <a
                className={`share-gig-option ${name.toLowerCase()}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="share-gig-icon">
                  <SocialIcon name={icon} size={24} />
                </span>
                {name}
              </a>
            </li>
          ))}
          <li>
            <button type="button" className="share-gig-option copy-link" onClick={copyLink}>
              <span className="share-gig-icon">
                {isCopied ? (
                  <Check size={22} aria-hidden="true" />
                ) : (
                  <Link2 size={22} aria-hidden="true" />
                )}
              </span>
              <span aria-live="polite">{isCopied ? 'Link copied' : 'Copy Link'}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>,
    document.body,
  )
}
