import { SERVICE_FEE_RATE, formatPrice } from '../../shared/pricing.service'

const SERVICE_FEE_LABEL = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 2,
}).format(SERVICE_FEE_RATE)

export function OrderSummary({ gig, pkg = null, price, serviceFee, total }) {
  const { daysToMake } = pkg || gig
  const image = gig.images?.[0]
  const features = Array.isArray(pkg?.features) ? pkg.features : []

  return (
    <section className="order-summary" aria-labelledby="order-summary-title">
      <h2 id="order-summary-title">Order summary</h2>
      <div className="order-summary-gig">
        {image && (
          <img src={image} alt={`${gig.title} thumbnail`} className="order-summary-image" />
        )}
        <h3>{gig.title}</h3>
      </div>
      {pkg && (
        <div className="order-summary-package">
          <h3>{pkg.title || pkg.tier}</h3>
          {features.length > 0 && (
            <ul aria-label="Package features">
              {features.map((feature) => (
                <li key={feature}>
                  <span aria-hidden="true">✓</span>
                  {feature}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <dl className="order-summary-totals">
        <div>
          <dt>Total delivery time</dt>
          <dd>{daysToMake === 1 ? '1 day' : `${daysToMake} days`}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>{formatPrice(price, { withCents: true })}</dd>
        </div>
        <div>
          <dt>Service fee ({SERVICE_FEE_LABEL})</dt>
          <dd>{formatPrice(serviceFee, { withCents: true })}</dd>
        </div>
        <div className="order-summary-total">
          <dt>Total</dt>
          <dd>{formatPrice(total, { withCents: true })}</dd>
        </div>
      </dl>
    </section>
  )
}
