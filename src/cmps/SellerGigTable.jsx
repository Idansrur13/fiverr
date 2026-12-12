import { Link } from 'react-router-dom'
import { GigActionsMenu } from './GigActionsMenu'
import { formatPrice } from '../../shared/pricing.service.js'

export function SellerGigTable({ gigs, onSetStatus, onRemoveGig }) {
  return (
    <table className="seller-gig-table">
      <thead>
        <tr>
          <th scope="col">Gig</th>
          <th scope="col" className="num-col">
            Price
          </th>
          <th scope="col" className="num-col">
            Orders
          </th>
          <th scope="col" className="num-col">
            Cancellations
          </th>
          <th scope="col" className="actions-col">
            <span className="visually-hidden">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {gigs.map((gig) => (
          <tr key={gig.id}>
            <td className="gig-cell">
              <div className="gig-info">
                {gig.images?.[0] ? (
                  <img src={gig.images[0]} alt="" />
                ) : (
                  <span className="gig-img-placeholder" aria-hidden="true" />
                )}
                <Link to={`/gig/${gig.id}`} className="gig-title">
                  {gig.title}
                </Link>
              </div>
            </td>
            <td className="num-col" data-label="Price">
              {formatPrice(gig.price)}
            </td>
            <td className="num-col" data-label="Orders">
              {gig.ordersCount || 0}
            </td>
            <td className="num-col" data-label="Cancellations">
              {gig.cancelledCount || 0}
            </td>
            <td className="actions-cell">
              <GigActionsMenu gig={gig} onSetStatus={onSetStatus} onRemove={onRemoveGig} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
