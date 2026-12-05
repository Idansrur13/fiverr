function formatDeliveryDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function DeliveryList({ deliveries = [] }) {
  const sortedDeliveries = [...deliveries].sort(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  )

  if (!sortedDeliveries.length) return null

  return (
    <section className="delivery-list" aria-labelledby="delivery-history-title">
      <h2 id="delivery-history-title">Delivery history</h2>
      {sortedDeliveries.map((delivery, index) => (
        <article
          className="delivery-list-item"
          key={delivery.id || `${delivery.createdAt}-${index}`}
        >
          <header>
            <h3>
              {index === 0 ? 'Latest delivery' : `Delivery ${sortedDeliveries.length - index}`}
            </h3>
            {formatDeliveryDate(delivery.createdAt) && (
              <time dateTime={new Date(delivery.createdAt).toISOString()}>
                {formatDeliveryDate(delivery.createdAt)}
              </time>
            )}
          </header>
          <p>{delivery.message}</p>
          {delivery.files?.length > 0 && (
            <ul aria-label="Delivery files">
              {delivery.files.map((file) => (
                <li key={file}>
                  <a href={file} target="_blank" rel="noreferrer">
                    {file.split('/').pop() || 'Download delivery file'}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </section>
  )
}
