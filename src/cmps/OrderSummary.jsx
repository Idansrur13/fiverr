export function OrderSummary({
  gig,
  pkg = null,
  quantity = 1,
  extras = [],
  price,
  serviceFee,
  total,
  daysToMake,
}) {
  const packageTitle = pkg?.title || pkg?.tier || 'Gig'
  const packagePrice = pkg
    ? Number(pkg.price) * quantity
    : Number(price ?? gig.price) - extras.reduce((sum, extra) => sum + Number(extra.price), 0)

  return (
    <section className="order-summary" aria-labelledby="order-summary-title">
      <h2 id="order-summary-title">Price summary</h2>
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
          <dd>${packagePrice.toFixed(2)}</dd>
        </div>
        {extras.map((extra) => (
          <div key={extra.id}>
            <dt>{extra.title}</dt>
            <dd>${Number(extra.price).toFixed(2)}</dd>
          </div>
        ))}
        <div>
          <dt>Service fee</dt>
          <dd>${serviceFee.toFixed(2)}</dd>
        </div>
        <div className="order-summary-total">
          <dt>Order total</dt>
          <dd>${total.toFixed(2)}</dd>
        </div>
      </dl>
    </section>
  )
}
