import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { orderService } from '../services/order.service'
import { uploadService } from '../services/upload.service'

const MAX_FILES = 5
const MAX_TEXT_LENGTH = 2500

export function OrderRequirementsPage() {
  const { orderId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function handleFilesChange(event) {
    const selectedFiles = [...event.target.files]
    event.target.value = ''
    if (!selectedFiles.length) return

    const availableSlots = MAX_FILES - files.length
    if (selectedFiles.length > availableSlots) {
      setErrorMsg(`You can upload up to ${MAX_FILES} files`)
    } else {
      setErrorMsg('')
    }

    const filesToUpload = selectedFiles.slice(0, availableSlots)
    if (!filesToUpload.length) return

    setIsUploading(true)
    try {
      const uploadedFiles = await Promise.all(
        filesToUpload.map(async (file) => ({
          name: file.name,
          url: await uploadService.uploadFile(file, 'deliveries'),
        })),
      )
      setFiles((currentFiles) => [...currentFiles, ...uploadedFiles])
    } catch {
      setErrorMsg('Could not upload the files. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  function removeFile(url) {
    setFiles((currentFiles) => currentFiles.filter((file) => file.url !== url))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting || isUploading) return

    const requirements = text.trim()
    if (requirements.length < 10) {
      setErrorMsg('Please enter at least 10 characters')
      return
    }
    if (requirements.length > MAX_TEXT_LENGTH) {
      setErrorMsg(`Requirements must be ${MAX_TEXT_LENGTH} characters or less`)
      return
    }

    setIsSubmitting(true)
    setErrorMsg('')
    try {
      await orderService.sendRequirements(orderId, {
        text: requirements,
        files: files.map((file) => file.url),
      })
      navigate(`/orders/${orderId}`, {
        replace: true,
        state: { paymentConfirmed: state?.paymentConfirmed },
      })
    } catch (error) {
      setErrorMsg(error?.response?.data?.error || error?.message || 'Could not send requirements.')
      setIsSubmitting(false)
    }
  }

  return (
    <section className="order-requirements-page">
      <header>
        <p className="order-requirements-eyebrow">Order #{orderId}</p>
        <h1>What do you need for this order?</h1>
        <p>Share the details the seller needs to get started.</p>
      </header>

      <form className="order-requirements-form" noValidate onSubmit={handleSubmit}>
        <label htmlFor="order-requirements-text">Order details</label>
        <textarea
          id="order-requirements-text"
          value={text}
          minLength={10}
          maxLength={MAX_TEXT_LENGTH}
          aria-required="true"
          rows={8}
          onChange={(event) => setText(event.target.value)}
        />
        <p className="order-requirements-character-count" aria-live="polite">
          {text.length}/{MAX_TEXT_LENGTH}
        </p>

        <label htmlFor="order-requirements-files">Attachments (optional)</label>
        <input
          id="order-requirements-files"
          type="file"
          multiple
          disabled={isUploading || files.length >= MAX_FILES}
          onChange={handleFilesChange}
        />
        <p className="order-requirements-file-hint">Up to {MAX_FILES} files.</p>
        {isUploading && <p role="status">Uploading files...</p>}
        {files.length > 0 && (
          <ul className="order-requirements-file-list">
            {files.map((file) => (
              <li key={file.url}>
                <a href={file.url} target="_blank" rel="noreferrer">
                  {file.name}
                </a>
                <button type="button" onClick={() => removeFile(file.url)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        {errorMsg && (
          <p className="order-requirements-error" role="alert">
            {errorMsg}
          </p>
        )}
        <div className="order-requirements-actions">
          <Link to={`/orders/${orderId}`}>Cancel</Link>
          <button type="submit" disabled={isSubmitting || isUploading}>
            {isSubmitting ? 'Sending...' : 'Send requirements'}
          </button>
        </div>
      </form>
    </section>
  )
}
