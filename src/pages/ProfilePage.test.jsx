import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfilePage } from './ProfilePage'

describe('ProfilePage', () => {
  it('uses the shared page title style', () => {
    render(<ProfilePage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Profile' })).toHaveClass('page-title')
  })
})
