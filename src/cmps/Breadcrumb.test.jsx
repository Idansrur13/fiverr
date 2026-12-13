import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Breadcrumb } from './Breadcrumb'

describe('Breadcrumb', () => {
  it('links home and to each item with a path, and marks the last one as the current page', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'Digital Marketing', to: '/categories/digital-marketing' },
            { label: 'SEO' },
          ]}
        />
      </MemoryRouter>,
    )
    const breadcrumb = within(screen.getByRole('navigation', { name: 'Breadcrumb' }))

    expect(breadcrumb.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(breadcrumb.getByRole('link', { name: 'Digital Marketing' })).toHaveAttribute(
      'href',
      '/categories/digital-marketing',
    )
    expect(breadcrumb.getByText('SEO')).toHaveAttribute('aria-current', 'page')
  })
})
