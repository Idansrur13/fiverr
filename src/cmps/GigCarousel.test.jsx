import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GigCarousel } from './GigCarousel'

// Moved from PopularServices.test.jsx (#200 removed Popular services): the carousel is still
// used by the logged in home page's rows (#148)
const ITEMS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']

function renderCarousel() {
  render(
    <GigCarousel
      items={ITEMS}
      getKey={(item) => item}
      itemsLabel="items"
      renderItem={(item) => <span>{item}</span>}
    />,
  )
}

// jsdom has no layout, so the list gets the sizes a browser would give it:
// 7 items of 208px in a 600px-wide list
function setListScroll({ scrollLeft = 0, clientWidth = 600, scrollWidth = 1456 } = {}) {
  const list = screen.getByRole('list')
  Object.defineProperties(list, {
    clientWidth: { value: clientWidth, configurable: true },
    scrollWidth: { value: scrollWidth, configurable: true },
    scrollLeft: { value: scrollLeft, configurable: true, writable: true },
  })
  list.firstElementChild.getBoundingClientRect = () => ({ width: 208 })
  fireEvent.scroll(list)
  return list
}

describe('GigCarousel', () => {
  it('hides the previous arrow at the start', () => {
    renderCarousel()
    setListScroll({ scrollLeft: 0 })

    expect(screen.queryByRole('button', { name: 'Previous items' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next items' })).toBeInTheDocument()
  })

  it('hides the next arrow at the end', () => {
    renderCarousel()
    setListScroll({ scrollLeft: 856 })

    expect(screen.getByRole('button', { name: 'Previous items' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next items' })).not.toBeInTheDocument()
  })

  it('shows both arrows in the middle and none when everything fits', () => {
    renderCarousel()
    setListScroll({ scrollLeft: 300 })
    expect(screen.getByRole('button', { name: 'Previous items' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next items' })).toBeInTheDocument()

    setListScroll({ scrollLeft: 0, clientWidth: 1456 })
    expect(screen.queryByRole('button', { name: /items$/ })).not.toBeInTheDocument()
  })

  it('scrolls the list on arrow click', async () => {
    const user = userEvent.setup()
    renderCarousel()
    const list = setListScroll({ scrollLeft: 0 })
    list.scrollBy = vi.fn()

    await user.click(screen.getByRole('button', { name: 'Next items' }))
    // The visible width minus one item: 600 - 208
    expect(list.scrollBy).toHaveBeenLastCalledWith({ left: 392, behavior: 'smooth' })

    setListScroll({ scrollLeft: 392 })
    await user.click(screen.getByRole('button', { name: 'Previous items' }))
    expect(list.scrollBy).toHaveBeenLastCalledWith({ left: -392, behavior: 'smooth' })
  })
})
