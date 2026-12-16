import type { OrderDetailResponse } from '@repo/contracts'
import { http } from '../../http'

export function getOrderDetail() {
  return http.get<OrderDetailResponse>('/rpc/order/detail')
}
