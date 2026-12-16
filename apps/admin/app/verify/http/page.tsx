import type { HealthResponse } from '@repo/contracts'
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card'
import { connection } from 'next/server'
import Link from 'next/link'
import { http } from '../../../src/http'

export default async function HttpPage() {
  await connection()
  const result = await http.get<HealthResponse>('/health')

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/" className="underline">
        Back to home
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Admin server HTTP verification</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p role="status">
            {result.ok
              ? 'Success'
              : `${result.error.code}: ${result.error.message}`}
          </p>
          <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
            {JSON.stringify(result, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </main>
  )
}
