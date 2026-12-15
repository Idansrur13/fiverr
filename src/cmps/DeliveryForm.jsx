import { useState } from 'react'
import { uploadService } from '../services/upload.service'

const MAX_FILES = 5
const MIN_MESSAGE_LENGTH = 10
const MAX_MESSAGE_LENGTH = 2000

export function DeliveryForm({ onSubmit, onCancel }) {
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleFilesChange(event) {
    const selectedFiles = Array.from(event.target.files || [])
    if (selectedFiles.length > MAX_FILES) {
      setError('You can attach up to 5 files.')
      setFiles(selectedFiles)
      return
    }
    setError('')
    setFiles(selectedFiles)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmedMessage = message.trim()
    if (trimmedMessage.length < MIN_MESSAGE_LENGTH || trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      setError('Your delivery message must be between 10 and 2000 characters.')
      return
    }
    if (files.length > MAX_FILES) {
      setError('You can attach up to 5 files.')
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      const fileUrls = await Promise.all(
        files.map((file) => uploadService.uploadDeliveryFile(file)),
      )
      await onSubmit({ message: trimmedMessage, files: fileUrls })
    } catch (submitError) {
      setError(submitError?.message || 'Could not submit the delivery. Please try again.')
      setIsSubmitting(false)
    }
  }

  return (
    <form className="delivery-form" onSubmit={handleSubmit}>
      <h2>Deliver your work</h2>
      <label htmlFor="delivery-message">Message</label>
      <textarea
        id="delivery-message"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        minLength={MIN_MESSAGE_LENGTH}
        maxLength={MAX_MESSAGE_LENGTH}
        required
        rows={5}
      />
      <label htmlFor="delivery-files">Files (up to 5)</label>
      <input
        id="delivery-files"
        type="file"
        multiple
        onChange={handleFilesChange}
        disabled={isSubmitting}
      />
      {files.length > 0 && <p>{files.length} file(s) selected</p>}
      {error && (
        <p className="delivery-form-error" role="alert">
          {error}
        </p>
      )}
      <div className="delivery-form-actions">
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Sending...' : 'Submit delivery'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
