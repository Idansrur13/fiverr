import { useState } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, X } from 'lucide-react'
import { uploadService } from '../services/upload.service'

const MAX_IMAGES = 5
const MAX_IMAGE_SIZE_MB = 5
const MAX_IMAGE_SIZE = MAX_IMAGE_SIZE_MB * 1024 * 1024

export function ImageUploader({ images, onChange }) {
  const [isUploading, setIsUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const freeSlots = MAX_IMAGES - images.length

  async function handleFiles(ev) {
    const files = [...ev.target.files]
    ev.target.value = ''
    if (!files.length) return

    const validFiles = files.filter(isValidImage)
    const filesToUpload = validFiles.slice(0, freeSlots)
    setErrorMsg(getFilesError(files, validFiles, filesToUpload))
    if (!filesToUpload.length) return

    setIsUploading(true)
    try {
      const urls = await Promise.all(filesToUpload.map((file) => uploadService.uploadImage(file)))
      onChange([...images, ...urls])
    } catch {
      setErrorMsg('Could not upload the image, please try again')
    } finally {
      setIsUploading(false)
    }
  }

  function removeImage(idx) {
    onChange(images.filter((_, imageIdx) => imageIdx !== idx))
  }

  function moveImage(idx, diff) {
    const newImages = [...images]
    ;[newImages[idx], newImages[idx + diff]] = [newImages[idx + diff], newImages[idx]]
    onChange(newImages)
  }

  return (
    <div className="image-uploader">
      <ul className="image-uploader-list">
        {images.map((url, idx) => (
          <li key={url} className="image-uploader-item">
            <img src={url} alt={`Gig image ${idx + 1}`} />
            {idx === 0 && <span className="image-uploader-cover">Cover</span>}
            <div className="image-uploader-actions">
              <button
                type="button"
                aria-label={`Move image ${idx + 1} left`}
                disabled={idx === 0}
                onClick={() => moveImage(idx, -1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label={`Move image ${idx + 1} right`}
                disabled={idx === images.length - 1}
                onClick={() => moveImage(idx, 1)}
              >
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                aria-label={`Remove image ${idx + 1}`}
                onClick={() => removeImage(idx)}
              >
                <X size={16} />
              </button>
            </div>
          </li>
        ))}

        {freeSlots > 0 && (
          <li>
            <label className="image-uploader-add" aria-busy={isUploading}>
              <input
                type="file"
                accept="image/*"
                multiple
                className="visually-hidden"
                aria-label="Upload images"
                disabled={isUploading}
                onChange={handleFiles}
              />
              <ImagePlus size={24} aria-hidden="true" />
              <span>{isUploading ? 'Uploading...' : 'Add image'}</span>
            </label>
          </li>
        )}
      </ul>

      <p className="image-uploader-hint">
        Up to {MAX_IMAGES} images, {MAX_IMAGE_SIZE_MB}MB each. The first image is the cover.
      </p>
      {errorMsg && (
        <p className="image-uploader-error" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  )
}

function getFilesError(files, validFiles, filesToUpload) {
  if (files.some((file) => !file.type.startsWith('image/'))) {
    return 'Only image files can be uploaded'
  }
  if (validFiles.length < files.length) return `Each image must be ${MAX_IMAGE_SIZE_MB}MB or less`
  if (filesToUpload.length < validFiles.length) return `You can upload up to ${MAX_IMAGES} images`
  return ''
}

function isValidImage(file) {
  return file.type.startsWith('image/') && file.size <= MAX_IMAGE_SIZE
}
