import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeFaq } from './HomeFaq'

describe('HomeFaq', () => {
  it('opens and closes a FAQ answer', async () => {
    const user = userEvent.setup()
    render(<HomeFaq />)
    const question = screen.getByRole('button', { name: 'What is makerr?' })
    const answer = screen.getByText(/makerr is a marketplace for freelance services/)

    expect(screen.getAllByRole('button')).toHaveLength(6)
    expect(question).toHaveAttribute('aria-expanded', 'false')
    expect(answer).not.toBeVisible()

    await user.click(question)
    expect(question).toHaveAttribute('aria-expanded', 'true')
    expect(answer).toBeVisible()

    await user.click(question)
    expect(question).toHaveAttribute('aria-expanded', 'false')
    expect(answer).not.toBeVisible()
  })

  it('keeps several answers open together', async () => {
    const user = userEvent.setup()
    render(<HomeFaq />)

    await user.click(screen.getByRole('button', { name: 'What is makerr?' }))
    await user.click(screen.getByRole('button', { name: 'How does payment work?' }))

    expect(screen.getByRole('button', { name: 'What is makerr?' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('button', { name: 'How does payment work?' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })
})
