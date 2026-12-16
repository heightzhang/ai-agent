import type { PingRequest } from '@repo/contracts'
import { connection } from 'next/server'
import { postPing } from '../../../../src/api/system/ping.api'
import { VerificationResult } from '../../_components/verification-result'

const payload: PingRequest = { name: 'web' }

export default async function PingPage() {
  await connection()
  const response = await postPing(payload)

  return (
    <VerificationResult
      title="System ping"
      request={{ method: 'POST', path: '/rpc/system/ping', body: payload }}
      response={response}
    />
  )
}
