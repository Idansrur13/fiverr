import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Check, PackageCheck, PencilLine, Wallet } from 'lucide-react'
import { becomeSeller } from '../store/user.actions'

const PERKS = ['Free to join', 'You set the prices', 'Work from anywhere']

const STEPS = [
  {
    icon: PencilLine,
    title: 'Create a Gig',
    txt: 'Describe the service you offer, choose your packages and prices, and add images of your work.',
  },
  {
    icon: PackageCheck,
    title: 'Deliver great work',
    txt: 'Buyers order your Gig. Keep them updated and deliver on time from the order page.',
  },
  {
    icon: Wallet,
    title: 'Get paid',
    txt: 'Once the buyer accepts your delivery, the order is completed and the money is yours.',
  },
]

export function StartSellingPage() {
  const user = useSelector((storeState) => storeState.userModule.user)
  const navigate = useNavigate()
  const [isSaving, setIsSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function onContinue() {
    setErrorMsg('')
    setIsSaving(true)
    try {
      await becomeSeller()
      navigate('/seller/gigs/new')
    } catch {
      setErrorMsg('Could not make you a seller. Please try again.')
      setIsSaving(false)
    }
  }

  if (user?.isSeller && !isSaving) return <Navigate to="/seller/dashboard" replace />

  return (
    <section className="start-selling-page">
      <header className="start-selling-hero">
        <p className="start-selling-eyebrow">Freelance on makerr</p>
        <h1 className="page-title">Work your way</h1>
        <p className="start-selling-subtitle">You bring the skill. We'll make earning easy.</p>
        <ul className="start-selling-perks">
          {PERKS.map((perk) => (
            <li key={perk}>
              <Check size={16} aria-hidden="true" />
              {perk}
            </li>
          ))}
        </ul>
      </header>

      <section className="start-selling-steps" aria-labelledby="start-selling-steps-title">
        <h2 id="start-selling-steps-title">Ready to start selling? Here's how it works</h2>
        <ol className="start-selling-step-list">
          {STEPS.map((step, idx) => {
            const Icon = step.icon
            return (
              <li key={step.title} className="start-selling-step">
                <span className="start-selling-step-icon" aria-hidden="true">
                  <Icon size={24} />
                </span>
                <div>
                  <h3>
                    <span className="start-selling-step-num">{idx + 1}.</span> {step.title}
                  </h3>
                  <p>{step.txt}</p>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="start-selling-actions">
          {errorMsg && (
            <p className="start-selling-error" role="alert">
              {errorMsg}
            </p>
          )}
          <button
            type="button"
            className="start-selling-continue"
            disabled={isSaving}
            onClick={onContinue}
          >
            {isSaving ? 'Saving...' : 'Continue'}
          </button>
        </div>
      </section>
    </section>
  )
}
