import { formatPrice } from '../../shared/pricing.service'

export function OrderSummary({
  gig,
  pkg = null,
  quantity = 1,
  extras = [],
  serviceFee,
  total,
  daysToMake,
}) {
  const packageTitle = pkg?.title || pkg?.tier || 'Gig'
  const packagePrice = Number(pkg?.price ?? gig.price) * quantity

  return (
    <section className="order-summary" aria-labelledby="order-summary-title">
      <h2 className="order-summary-title" id="order-summary-title">
        Price summary
      </h2>
      <dl className="order-summary-totals">
        <div>
          <dt>
            {packageTitle}
            {quantity > 1 && <span> × {quantity}</span>}
            {daysToMake !== undefined && (
              <small>
                {daysToMake} {daysToMake === 1 ? 'day' : 'days'} delivery
              </small>
            )}
          </dt>
          <dd>{formatPrice(packagePrice, { withCents: true })}</dd>
        </div>
        {extras.map((extra) => (
          <div key={extra.id}>
            <dt>{extra.title}</dt>
            <dd>{formatPrice(extra.price, { withCents: true })}</dd>
          </div>
        ))}
        <div>
          <dt>Service fee</dt>
          <dd>{formatPrice(serviceFee, { withCents: true })}</dd>
        </div>
        <div className="order-summary-total">
          <dt>Order total</dt>
          <dd>{formatPrice(total, { withCents: true })}</dd>
        </div>
      </dl>
    </section>
  )
}
