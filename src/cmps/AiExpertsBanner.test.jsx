import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AiExpertsBanner } from './AiExpertsBanner'

describe('AiExpertsBanner', () => {
  it('links Find AI Experts to AI services', () => {
    render(
      <MemoryRouter>
        <AiExpertsBanner />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: "Automate your business with makerr's AI experts" }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find AI Experts' })).toHaveAttribute(
      'href',
      '/explore?category=ai-services',
    )
  })
})
