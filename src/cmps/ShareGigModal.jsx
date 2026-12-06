import { useEffect, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { SocialIcon } from './SocialIcon'
import { GigModal } from './GigModal'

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
  const url = `${window.location.origin}/gig/${gig.id}`
  const shareOptions = getShareOptions(url, gig.title)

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

  return (
    <GigModal titleId="share-gig-title" className="share-gig-modal" onClose={onClose}>
      <h2 id="share-gig-title">Share This Gig</h2>
      <p className="gig-modal-subtitle">Spread the word about this Gig on makerr</p>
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
    </GigModal>
  )
}
