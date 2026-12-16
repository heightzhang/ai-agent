import { connection } from 'next/server'
import { getUserProfile } from '../../../../src/api/user/profile.api'
import { VerificationResult } from '../../_components/verification-result'

export default async function UserProfilePage() {
  await connection()
  const response = await getUserProfile()

  return (
    <VerificationResult
      title="User profile (mock)"
      request={{ method: 'GET', path: '/rpc/user/profile' }}
      response={response}
    />
  )
}
