import { useEffect, useState } from 'react'
import { CircleCheck } from 'lucide-react'
import { GigModal } from './GigModal'
import { REPORT_REASONS, reportService } from '../services/report.service'

const DETAILS_MAX_LENGTH = 500

export function ReportGigModal({ gig, userId, onClose }) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [status, setStatus] = useState('loading')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let isCancelled = false
    reportService
      .hasReported(userId, gig.id)
      .then((isReported) => {
        if (!isCancelled) setStatus(isReported ? 'reported' : 'form')
      })
      .catch(() => {
        if (!isCancelled) setStatus('form')
      })
    return () => {
      isCancelled = true
    }
  }, [userId, gig.id])

  async function onSubmit(ev) {
    ev.preventDefault()
    setStatus('sending')
    setErrorMsg('')
    try {
      await reportService.add({ gigId: gig.id, userId, reason, details })
      setStatus('sent')
    } catch (err) {
      setErrorMsg(err.message || 'Could not send the report. Please try again.')
      setStatus('form')
    }
  }

  if (status === 'sent' || status === 'reported') {
    return (
      <GigModal titleId="report-gig-title" className="report-gig-modal" onClose={onClose}>
        <CircleCheck className="report-gig-done-icon" size={48} aria-hidden="true" />
        <h2 id="report-gig-title">
          {status === 'sent' ? 'Thanks for letting us know' : 'You already reported this Gig'}
        </h2>
        <p className="gig-modal-subtitle">
          Our team will review this Gig and take action if it breaks our rules.
        </p>
        <button type="button" className="report-gig-submit" onClick={onClose}>
          Done
        </button>
      </GigModal>
    )
  }

  return (
    <GigModal titleId="report-gig-title" className="report-gig-modal" onClose={onClose}>
      <h2 id="report-gig-title">Report an issue</h2>
      <p className="gig-modal-subtitle">What&apos;s the problem with this Gig?</p>
      <form className="report-gig-form" onSubmit={onSubmit}>
        <fieldset disabled={status !== 'form'}>
          <legend className="visually-hidden">Reason</legend>
          {REPORT_REASONS.map((reportReason) => (
            <label key={reportReason} className="report-gig-reason">
              <input
                type="radio"
                name="report-reason"
                value={reportReason}
                checked={reason === reportReason}
                onChange={() => setReason(reportReason)}
              />
              {reportReason}
            </label>
          ))}
          <label className="report-gig-details">
            <span>Tell us more (optional)</span>
            <textarea
              rows={3}
              maxLength={DETAILS_MAX_LENGTH}
              value={details}
              onChange={(ev) => setDetails(ev.target.value)}
            />
          </label>
        </fieldset>
        {errorMsg && (
          <p className="report-gig-error" role="alert">
            {errorMsg}
          </p>
        )}
        <div className="report-gig-actions">
          <button type="button" className="report-gig-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="report-gig-submit"
            disabled={!reason || status !== 'form'}
          >
            {status === 'sending' ? 'Sending...' : 'Send report'}
          </button>
        </div>
      </form>
    </GigModal>
  )
}
