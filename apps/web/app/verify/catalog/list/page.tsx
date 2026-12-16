import { connection } from 'next/server'
import { getCatalogList } from '../../../../src/api/catalog/list.api'
import { VerificationResult } from '../../_components/verification-result'

export default async function CatalogListPage() {
  await connection()
  const response = await getCatalogList()

  return (
    <VerificationResult
      title="Catalog list (mock)"
      request={{ method: 'GET', path: '/rpc/catalog/list' }}
      response={response}
    />
  )
}
