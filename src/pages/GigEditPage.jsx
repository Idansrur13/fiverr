import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { GigForm } from '../cmps/GigForm'
import { gigService } from '../services/gig.service'
import { saveGig } from '../store/gig.actions'

export function GigEditPage() {
  const { gigId } = useParams()
  const navigate = useNavigate()
  const routeKey = gigId ?? 'new'
  const [formData, setFormData] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [saveErrorMsg, setSaveErrorMsg] = useState('')
  const loadedData = formData?.routeKey === routeKey ? formData : null
  const loadErrorMsg = loadError?.routeKey === routeKey ? loadError.msg : ''

  useEffect(() => {
    let isCancelled = false

    Promise.all([
      gigService.queryCategories(),
      gigId ? gigService.getSellerGig(gigId) : gigService.getEmptyGig(),
    ])
      .then(([categories, gig]) => {
        if (!isCancelled) setFormData({ routeKey, categories, gig })
      })
      .catch((err) => {
        if (isCancelled) return
        const msg =
          err.response?.status === 404
            ? 'Gig not found'
            : 'Could not load the gig form, please try again'
        setLoadError({ routeKey, msg })
      })

    return () => {
      isCancelled = true
    }
  }, [gigId, routeKey])

  async function onSave(gigToSave) {
    try {
      setSaveErrorMsg('')
      await saveGig(gigId ? { ...gigToSave, id: gigId } : gigToSave)
      navigate('/seller/gigs')
    } catch (err) {
      setSaveErrorMsg(err.response?.data?.error || 'Could not save the gig, please try again')
    }
  }

  return (
    <section className="gig-edit-page">
      <h1 className="page-title">{gigId ? 'Edit gig' : 'Create a new gig'}</h1>

      {loadErrorMsg ? (
        <div className="gig-edit-msg">
          <p role="alert">{loadErrorMsg}</p>
          <Link to="/seller/gigs">Back to my gigs</Link>
        </div>
      ) : !loadedData ? (
        <p className="gig-edit-msg">Loading...</p>
      ) : (
        <>
          {saveErrorMsg && (
            <p className="gig-edit-error" role="alert">
              {saveErrorMsg}
            </p>
          )}
          <GigForm
            key={routeKey}
            gig={loadedData.gig}
            categories={loadedData.categories}
            onSave={onSave}
          />
        </>
      )}
    </section>
  )
}
