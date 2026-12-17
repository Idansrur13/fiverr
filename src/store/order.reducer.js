import { getOrderCounts } from '../../shared/order-status.js'

export const SET_ORDERS = 'SET_ORDERS'
export const SET_BUYER_ORDERS = 'SET_BUYER_ORDERS'
export const ADD_ORDER = 'ADD_ORDER'
export const UPDATE_ORDER = 'UPDATE_ORDER'

const initialState = {
  orders: [],
  buyerOrders: [],
  counts: getOrderCounts([]),
}

export function orderReducer(state = initialState, action = {}) {
  switch (action.type) {
    case SET_ORDERS:
      return {
        ...state,
        orders: action.orders,
        counts: action.counts || getOrderCounts(action.orders),
      }
    case SET_BUYER_ORDERS:
      return { ...state, buyerOrders: action.buyerOrders }
    case ADD_ORDER:
      return {
        ...state,
        orders: [action.order, ...state.orders],
        counts: moveOrderCount(state, null, action.order),
        buyerOrders: [action.order, ...state.buyerOrders],
      }
    case UPDATE_ORDER: {
      const prevOrder = state.orders.find((order) => order.id === action.order.id)
      const orders = prevOrder
        ? state.orders.map((order) => (order.id === action.order.id ? action.order : order))
        : [action.order, ...state.orders]
      return {
        ...state,
        orders,
        counts: moveOrderCount(state, prevOrder, action.order),
        buyerOrders: state.buyerOrders.map((order) =>
          order.id === action.order.id ? action.order : order,
        ),
      }
    }
    default:
      return state
  }
}

function moveOrderCount({ counts, orders }, prevOrder, nextOrder) {
  const prevCounts = getOrderCounts(prevOrder ? [prevOrder] : [])
  const nextCounts = getOrderCounts([nextOrder])
  return Object.fromEntries(
    Object.entries(counts || getOrderCounts(orders)).map(([status, count]) => [
      status,
      count - prevCounts[status] + nextCounts[status],
    ]),
  )
}
