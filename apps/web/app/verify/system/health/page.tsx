import { connection } from 'next/server'
import { getHealth } from '../../../../src/api/system/health.api'
import { VerificationResult } from '../../_components/verification-result'

export default async function HealthPage() {
  await connection()
  const response = await getHealth()

  return (
    <VerificationResult
      title="System health"
      request={{ method: 'GET', path: '/health' }}
      response={response}
    />
  )
}
