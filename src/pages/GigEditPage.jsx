import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GigForm } from '../cmps/GigForm'
import { gigService } from '../services/gig.service'
import { saveGig } from '../store/gig.actions'

export function GigEditPage() {
  const navigate = useNavigate()
  const [errorMsg, setErrorMsg] = useState('')

  async function onSave({ title, price }) {
    const emptyGig = gigService.getEmptyGig()
    const [basicPackage] = emptyGig.packages

    try {
      setErrorMsg('')
      await saveGig({ ...emptyGig, title, packages: [{ ...basicPackage, price }] })
      navigate('/seller/gigs')
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Could not save the gig, please try again')
    }
  }

  return (
    <section className="gig-edit-page">
      <h1>Create a new gig</h1>
      {errorMsg && (
        <p className="gig-edit-error" role="alert">
          {errorMsg}
        </p>
      )}
      <GigForm onSave={onSave} />
    </section>
  )
}
