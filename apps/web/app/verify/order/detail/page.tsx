import { connection } from 'next/server'
import { getOrderDetail } from '../../../../src/api/order/detail.api'
import { VerificationResult } from '../../_components/verification-result'

export default async function OrderDetailPage() {
  await connection()
  const response = await getOrderDetail()

  return (
    <VerificationResult
      title="Order detail (mock)"
      request={{ method: 'GET', path: '/rpc/order/detail' }}
      response={response}
    />
  )
}
