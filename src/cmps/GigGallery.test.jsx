import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { GigGallery } from './GigGallery'
import gigs from '../data/gigs.json'

describe('GigGallery', () => {
  const { images } = gigs.find((gig) => gig.id === 'g101')

  it('shows the first image as the main image', () => {
    render(<GigGallery images={images} />)
    const mainImg = screen.getByAltText('Gig preview 1')
    expect(mainImg.src).toBe(images[0])
  })

  it('changes the main image when a thumbnail is clicked', () => {
    render(<GigGallery images={images} />)
    const secondThumbImg = screen.getByAltText('Thumbnail 2')
    fireEvent.click(secondThumbImg.closest('button'))

    const mainImg = screen.getByAltText('Gig preview 2')
    expect(mainImg.src).toBe(images[1])
  })

  it('slides the track to the chosen image', () => {
    const { container } = render(<GigGallery images={images} />)
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))

    const track = container.querySelector('.gig-gallery-track')
    expect(track.style.transform).toBe('translateX(-100%)')
    expect(screen.getByAltText('Thumbnail 2').closest('button')).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('hides the images that are not shown from screen readers', () => {
    const { container } = render(<GigGallery images={images} />)
    const slides = container.querySelectorAll('.gig-gallery-slide')

    expect(slides[0]).toHaveAttribute('aria-hidden', 'false')
    expect(slides[1]).toHaveAttribute('aria-hidden', 'true')
  })

  it('scrolls only the thumbnails row to the active thumbnail, not the page', () => {
    const { container } = render(<GigGallery images={images} />)
    const thumbs = container.querySelector('.gig-gallery-thumbs')
    const secondThumb = thumbs.children[1]
    thumbs.scrollBy = vi.fn()
    secondThumb.scrollIntoView = vi.fn()
    thumbs.getBoundingClientRect = () => ({ left: 0, right: 150 })
    secondThumb.getBoundingClientRect = () => ({ left: 106, right: 206 })

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))

    expect(thumbs.scrollBy).toHaveBeenCalledWith({ left: 56, behavior: 'smooth' })
    expect(secondThumb.scrollIntoView).not.toHaveBeenCalled()
  })
})
