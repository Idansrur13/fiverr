import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ComparePackages } from './ComparePackages'

const packages = [
  {
    id: 'basic',
    tier: 'BASIC',
    title: 'Starter logo',
    price: 40,
    description: 'One logo concept',
    revisions: 1,
    daysToMake: 2,
    features: ['Logo concept', 'PNG file'],
  },
  {
    id: 'standard',
    tier: 'STANDARD',
    title: 'Brand logo',
    price: 90,
    description: 'A complete logo package',
    revisions: 3,
    daysToMake: 4,
    features: ['Logo concept', 'PNG file', 'Source files'],
  },
  {
    id: 'premium',
    tier: 'PREMIUM',
    title: 'Full brand',
    price: 150,
    description: 'A full brand identity',
    revisions: 5,
    daysToMake: 6,
    features: ['Logo concept', 'PNG file', 'Source files', 'Brand guide'],
  },
]

describe('ComparePackages', () => {
  it('renders a column for each package with its price', () => {
    render(<ComparePackages packages={packages} onSelect={() => {}} />)

    const packageHeaders = screen.getAllByRole('columnheader')
    expect(packageHeaders).toHaveLength(4)
    expect(within(packageHeaders[1]).getByText('Basic')).toBeInTheDocument()
    expect(within(packageHeaders[2]).getByText('Standard')).toBeInTheDocument()
    expect(within(packageHeaders[3]).getByText('Premium')).toBeInTheDocument()
    expect(screen.getAllByText('$40')).toHaveLength(2)
    expect(screen.getAllByText('$90')).toHaveLength(2)
    expect(screen.getAllByText('$150')).toHaveLength(2)
    expect(screen.getByText('One logo concept')).toBeInTheDocument()
    expect(screen.getByText('A complete logo package')).toBeInTheDocument()
  })

  it('marks the features included in each package', () => {
    render(<ComparePackages packages={packages} onSelect={() => {}} />)

    const sourceFilesRow = screen.getByRole('row', { name: /Source files/ })
    expect(within(sourceFilesRow).getAllByLabelText('Source files included')).toHaveLength(2)
    expect(within(sourceFilesRow).getAllByRole('cell')).toHaveLength(3)
  })

  it('renders the revisions and delivery time rows', () => {
    render(<ComparePackages packages={packages} onSelect={() => {}} />)

    const revisionsRow = screen.getByRole('row', { name: /Revisions/ })
    const deliveryRow = screen.getByRole('row', { name: /Delivery Time/ })
    expect(within(revisionsRow).getByText('1')).toBeInTheDocument()
    expect(within(revisionsRow).getByText('3')).toBeInTheDocument()
    expect(within(revisionsRow).getByText('5')).toBeInTheDocument()
    expect(within(deliveryRow).getByText('2 days')).toBeInTheDocument()
    expect(within(deliveryRow).getByText('4 days')).toBeInTheDocument()
    expect(within(deliveryRow).getByText('6 days')).toBeInTheDocument()
  })

  it('selects a package from Select', () => {
    const onSelect = vi.fn()
    render(<ComparePackages packages={packages} selectedIdx={0} onSelect={onSelect} />)

    fireEvent.click(screen.getByRole('button', { name: 'Select Standard' }))

    expect(onSelect).toHaveBeenCalledWith('STANDARD')
  })
})
