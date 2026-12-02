import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ImageUploader } from './ImageUploader'
import { uploadService } from '../services/upload.service'

const MB = 1024 * 1024

function makeFile(name, type, size = 1000) {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

function makeImages(count) {
  return Array.from({ length: count }, (_, idx) => `https://example.test/img-${idx + 1}.jpg`)
}

function Wrapper({ initialImages, onChange }) {
  const [images, setImages] = useState(initialImages)
  return (
    <ImageUploader
      images={images}
      onChange={(newImages) => {
        setImages(newImages)
        onChange(newImages)
      }}
    />
  )
}

function renderUploader(initialImages = []) {
  const onChange = vi.fn()
  const user = userEvent.setup({ applyAccept: false })
  render(<Wrapper initialImages={initialImages} onChange={onChange} />)
  return { onChange, user }
}

function getShownImages() {
  return screen.queryAllByRole('img').map((img) => img.getAttribute('src'))
}

describe('ImageUploader', () => {
  let uploadSpy

  beforeEach(() => {
    let uploadCount = 0
    uploadSpy = vi
      .spyOn(uploadService, 'uploadImage')
      .mockImplementation(async () => `https://storage.test/uploaded-${++uploadCount}.jpg`)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uploads an image and shows a preview', async () => {
    const { onChange, user } = renderUploader(makeImages(1))
    const file = makeFile('logo.png', 'image/png')

    await user.upload(screen.getByLabelText('Upload images'), file)

    expect(uploadSpy).toHaveBeenCalledWith(file)
    expect(onChange).toHaveBeenCalledWith([
      'https://example.test/img-1.jpg',
      'https://storage.test/uploaded-1.jpg',
    ])
    expect(await screen.findByRole('img', { name: 'Gig image 2' })).toHaveAttribute(
      'src',
      'https://storage.test/uploaded-1.jpg',
    )
  })

  it('rejects a file that is not an image', async () => {
    const { onChange, user } = renderUploader()

    await user.upload(screen.getByLabelText('Upload images'), makeFile('notes.txt', 'text/plain'))

    expect(screen.getByRole('alert')).toHaveTextContent('Only image files can be uploaded')
    expect(uploadSpy).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('rejects a file larger than 5MB', async () => {
    const { onChange, user } = renderUploader()
    const bigFile = makeFile('big.jpg', 'image/jpeg', 5 * MB + 1)

    await user.upload(screen.getByLabelText('Upload images'), bigFile)

    expect(screen.getByRole('alert')).toHaveTextContent('Each image must be 5MB or less')
    expect(uploadSpy).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('allows up to 5 images', async () => {
    const { onChange, user } = renderUploader(makeImages(4))

    await user.upload(screen.getByLabelText('Upload images'), [
      makeFile('one.png', 'image/png'),
      makeFile('two.png', 'image/png'),
    ])

    expect(uploadSpy).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith([...makeImages(4), 'https://storage.test/uploaded-1.jpg'])
    expect(await screen.findByRole('alert')).toHaveTextContent('You can upload up to 5 images')
    expect(getShownImages()).toHaveLength(5)
    expect(screen.queryByLabelText('Upload images')).not.toBeInTheDocument()
  })

  it('removes an image', async () => {
    const { onChange, user } = renderUploader(makeImages(3))

    await user.click(screen.getByRole('button', { name: 'Remove image 2' }))

    expect(onChange).toHaveBeenCalledWith([
      'https://example.test/img-1.jpg',
      'https://example.test/img-3.jpg',
    ])
    expect(getShownImages()).toEqual([
      'https://example.test/img-1.jpg',
      'https://example.test/img-3.jpg',
    ])
  })

  it('moves an image so another one becomes the cover', async () => {
    const { user } = renderUploader(makeImages(2))

    expect(screen.getByRole('button', { name: 'Move image 1 left' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Move image 2 left' }))

    expect(getShownImages()).toEqual([
      'https://example.test/img-2.jpg',
      'https://example.test/img-1.jpg',
    ])
  })

  it('shows an error when the upload fails', async () => {
    uploadSpy.mockRejectedValue(new Error('Bucket not found'))
    const { onChange, user } = renderUploader()

    await user.upload(screen.getByLabelText('Upload images'), makeFile('logo.png', 'image/png'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not upload the image, please try again',
    )
    expect(onChange).not.toHaveBeenCalled()
  })
})
