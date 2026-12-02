import { describe, it, expect, vi, afterEach } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GigForm } from './GigForm'
import { uploadService } from '../services/upload.service'

const categories = [
  { id: 'c1', name: 'Graphics & Design', slug: 'graphics-design', parentId: null },
  { id: 'c2', name: 'Programming & Tech', slug: 'programming-tech', parentId: null },
]

const existingGig = {
  id: 'gig-1',
  title: 'I will design a modern logo',
  category: 'programming-tech',
  description: 'Two concepts and unlimited love',
  tags: ['logo', 'branding'],
  images: ['https://example.test/logo.jpg'],
  status: 'PAUSED',
  packages: [
    {
      id: 'p1',
      tier: 'BASIC',
      title: 'Starter',
      description: 'One concept',
      price: 25,
      daysToMake: 3,
      revisions: 1,
      features: ['Logo transparency'],
    },
    {
      id: 'p2',
      tier: 'STANDARD',
      title: 'Standard',
      description: 'Two concepts',
      price: 60,
      daysToMake: 5,
      revisions: 3,
      features: [],
    },
    {
      id: 'p3',
      tier: 'PREMIUM',
      title: 'Brand kit',
      description: 'Logo, colors and fonts',
      price: 150,
      daysToMake: 10,
      revisions: 5,
      features: ['Brand guide'],
    },
  ],
}

function renderForm(props = {}) {
  const onSave = vi.fn().mockResolvedValue()
  const user = userEvent.setup()
  render(<GigForm categories={categories} onSave={onSave} {...props} />)
  return { onSave, user }
}

function getPackage(name) {
  return within(screen.getByRole('group', { name }))
}

function fillPackage(name, { title, price, days }) {
  const pkg = getPackage(name)
  fireEvent.change(pkg.getByLabelText('Name'), { target: { value: title } })
  fireEvent.change(pkg.getByLabelText('Price ($)'), { target: { value: String(price) } })
  fireEvent.change(pkg.getByLabelText('Delivery days'), { target: { value: String(days) } })
}

describe('GigForm', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('requires title, category and description', async () => {
    const { onSave, user } = renderForm()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Title is required')).toBeInTheDocument()
    expect(screen.getByText('Choose a category')).toBeInTheDocument()
    expect(screen.getByText('Description is required')).toBeInTheDocument()
    expect(screen.getByLabelText('Gig title')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Gig title')).toHaveFocus()
    expect(getPackage('Basic').getByText('Name is required')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows an error when the title is longer than 80 characters', async () => {
    const { onSave, user } = renderForm()

    fireEvent.change(screen.getByLabelText('Gig title'), { target: { value: 'a'.repeat(81) } })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Title must be 80 characters or less')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('loads an existing gig for editing', () => {
    renderForm({ gig: existingGig })

    expect(screen.getByLabelText('Gig title')).toHaveValue('I will design a modern logo')
    expect(screen.getByLabelText('Category')).toHaveValue('programming-tech')
    expect(screen.getByLabelText('Tags')).toHaveValue('logo, branding')
    expect(screen.getByLabelText('Status')).toHaveValue('PAUSED')
    expect(screen.getByLabelText('Gig description')).toHaveValue('Two concepts and unlimited love')
    expect(getPackage('Basic').getByLabelText('Name')).toHaveValue('Starter')
    expect(getPackage('Premium').getByLabelText('Price ($)')).toHaveValue(150)
    expect(getPackage('Premium').getByText('Brand guide')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Gig image 1' })).toHaveAttribute(
      'src',
      'https://example.test/logo.jpg',
    )
  })

  it('calls onSave with all fields and packages', async () => {
    vi.spyOn(uploadService, 'uploadImage').mockResolvedValue('https://storage.test/logo.png')
    const { onSave, user } = renderForm()

    fireEvent.change(screen.getByLabelText('Gig title'), {
      target: { value: '  I will design your logo  ' },
    })
    await user.selectOptions(screen.getByLabelText('Category'), 'graphics-design')
    fireEvent.change(screen.getByLabelText('Tags'), {
      target: { value: 'logo, branding, logo' },
    })
    await user.selectOptions(screen.getByLabelText('Status'), 'DRAFT')
    fireEvent.change(screen.getByLabelText('Gig description'), {
      target: { value: 'A clean logo for your brand' },
    })
    fillPackage('Basic', { title: 'Basic logo', price: 25, days: 3 })
    fillPackage('Standard', { title: 'Standard logo', price: 60, days: 5 })
    fillPackage('Premium', { title: 'Brand kit', price: 150, days: 10 })
    fireEvent.change(getPackage('Premium').getByLabelText('Revisions'), {
      target: { value: '5' },
    })
    await user.type(
      getPackage('Premium').getByLabelText('New feature for Premium'),
      'Brand guide{Enter}',
    )
    await user.upload(
      screen.getByLabelText('Upload images'),
      new File(['x'], 'logo.png', { type: 'image/png' }),
    )
    await screen.findByRole('img', { name: 'Gig image 1' })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onSave).toHaveBeenCalledWith({
      title: 'I will design your logo',
      category: 'graphics-design',
      description: 'A clean logo for your brand',
      tags: ['logo', 'branding'],
      images: ['https://storage.test/logo.png'],
      status: 'DRAFT',
      packages: [
        {
          tier: 'BASIC',
          title: 'Basic logo',
          description: '',
          price: 25,
          daysToMake: 3,
          revisions: 0,
          features: [],
        },
        {
          tier: 'STANDARD',
          title: 'Standard logo',
          description: '',
          price: 60,
          daysToMake: 5,
          revisions: 0,
          features: [],
        },
        {
          tier: 'PREMIUM',
          title: 'Brand kit',
          description: '',
          price: 150,
          daysToMake: 10,
          revisions: 5,
          features: ['Brand guide'],
        },
      ],
    })
  })

  it('rejects more than 5 tags', async () => {
    const { onSave, user } = renderForm({ gig: existingGig })

    await user.clear(screen.getByLabelText('Tags'))
    fireEvent.change(screen.getByLabelText('Tags'), {
      target: { value: 'a, b, c, d, e, f' },
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Add up to 5 tags')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })
})
