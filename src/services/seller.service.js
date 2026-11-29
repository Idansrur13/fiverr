import { httpService } from './http.service'

export const sellerService = {
  getStats,
}

function getStats() {
  return httpService.get('seller/stats')
}
