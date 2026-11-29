import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PackagesEditor } from './PackagesEditor'
import { PACKAGE_TIERS, gigService } from '../services/gig.service'

function Wrapper({ onChange, showAllErrors }) {
  const [packages, setPackages] = useState(PACKAGE_TIERS.map(gigService.getEmptyPackage))
  return (
    <PackagesEditor
      packages={packages}
      showAllErrors={showAllErrors}
      onChange={(newPackages) => {
        setPackages(newPackages)
        onChange(newPackages)
      }}
    />
  )
}

function renderEditor({ showAllErrors = false } = {}) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  render(<Wrapper onChange={onChange} showAllErrors={showAllErrors} />)
  return { onChange, user }
}

function getPackage(name) {
  return within(screen.getByRole('group', { name }))
}

describe('PackagesEditor', () => {
  it('renders three packages', () => {
    renderEditor()

    expect(screen.getAllByRole('group')).toHaveLength(3)
    ;['Basic', 'Standard', 'Premium'].forEach((name) => {
      const pkg = getPackage(name)
      expect(pkg.getByLabelText('Name')).toBeInTheDocument()
      expect(pkg.getByLabelText('Description')).toBeInTheDocument()
      expect(pkg.getByLabelText('Price ($)')).toBeInTheDocument()
      expect(pkg.getByLabelText('Delivery days')).toBeInTheDocument()
      expect(pkg.getByLabelText('Revisions')).toBeInTheDocument()
      expect(pkg.getByLabelText(`New feature for ${name}`)).toBeInTheDocument()
    })
  })

  it('validates price and delivery days for each package', async () => {
    const { user } = renderEditor()
    const standard = getPackage('Standard')

    await user.type(standard.getByLabelText('Price ($)'), '0')
    await user.type(standard.getByLabelText('Delivery days'), '91')
    await user.tab()

    expect(standard.getByText('Price must be between 1 and 100,000')).toBeInTheDocument()
    expect(standard.getByText('Delivery days must be between 1 and 90')).toBeInTheDocument()
    expect(standard.getByLabelText('Price ($)')).toHaveAttribute('aria-invalid', 'true')
    expect(getPackage('Basic').queryByText(/must be between/)).not.toBeInTheDocument()

    await user.clear(standard.getByLabelText('Price ($)'))
    await user.type(standard.getByLabelText('Price ($)'), '40')
    await user.clear(standard.getByLabelText('Delivery days'))
    await user.type(standard.getByLabelText('Delivery days'), '2.5')
    expect(standard.queryByText(/Price must be/)).not.toBeInTheDocument()
    expect(standard.getByText('Delivery days must be between 1 and 90')).toBeInTheDocument()
  })

  it('shows the errors of every package after a save attempt', () => {
    renderEditor({ showAllErrors: true })

    ;['Basic', 'Standard', 'Premium'].forEach((name) => {
      expect(getPackage(name).getByText('Name is required')).toBeInTheDocument()
      expect(getPackage(name).getByText(/Price must be/)).toBeInTheDocument()
    })
  })

  it('adds and removes a feature', async () => {
    const { onChange, user } = renderEditor()
    const premium = getPackage('Premium')

    await user.type(premium.getByLabelText('New feature for Premium'), 'Source file{Enter}')
    await user.type(premium.getByLabelText('New feature for Premium'), 'Vector file')
    await user.click(premium.getByRole('button', { name: 'Add feature to Premium' }))

    expect(premium.getByText('Source file')).toBeInTheDocument()
    expect(premium.getByText('Vector file')).toBeInTheDocument()
    expect(premium.getByLabelText('New feature for Premium')).toHaveValue('')
    expect(onChange.mock.lastCall[0].find((pkg) => pkg.tier === 'PREMIUM').features).toEqual([
      'Source file',
      'Vector file',
    ])

    await user.click(premium.getByRole('button', { name: 'Remove Source file from Premium' }))

    expect(premium.queryByText('Source file')).not.toBeInTheDocument()
    expect(onChange.mock.lastCall[0].find((pkg) => pkg.tier === 'PREMIUM').features).toEqual([
      'Vector file',
    ])
  })
})
