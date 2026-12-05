import { Link } from 'react-router-dom'

const STEPS = [
  { id: 1, label: 'Order Details' },
  { id: 2, label: 'Confirm & Pay' },
  { id: 3, label: 'Submit Requirements' },
]

export function CheckoutSteps({ activeStep = 2, completedSteps = [1], previousUrl, nextUrl }) {
  return (
    <nav className="checkout-steps" aria-label="Checkout steps">
      <ol>
        {STEPS.map(({ id, label }) => {
          const isActive = id === activeStep
          const isComplete = completedSteps.includes(id)
          const destination = id === 1 ? previousUrl : id === 3 ? nextUrl : null
          const step = (
            <>
              <span className="checkout-step-number" aria-hidden="true">
                {isComplete ? '✓' : id}
              </span>
              <span>{label}</span>
            </>
          )

          return (
            <li
              key={id}
              className={[
                'checkout-step',
                isActive && 'is-active',
                isComplete && 'is-complete',
                !destination && !isActive && !isComplete && 'is-unavailable',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={isActive ? 'step' : undefined}
            >
              {destination ? (
                <Link to={destination}>{step}</Link>
              ) : (
                <span aria-disabled={!isActive && !isComplete}>{step}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
