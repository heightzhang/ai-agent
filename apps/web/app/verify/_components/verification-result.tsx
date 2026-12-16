import type { ApiResponse } from '@repo/contracts'
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card'
import Link from 'next/link'

interface VerificationResultProps {
  title: string
  request: {
    method: 'GET' | 'POST'
    path: string
    body?: unknown
  }
  response: ApiResponse<unknown>
}

export function VerificationResult({
  title,
  request,
  response,
}: VerificationResultProps) {
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/" className="underline">
        Back to home
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>{title}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p role="status">
            {response.ok
              ? 'Success'
              : `${response.error.code}: ${response.error.message}`}
          </p>
          <section className="space-y-2">
            <h2 className="font-medium">Request</h2>
            <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
              {JSON.stringify(request, null, 2)}
            </pre>
          </section>
          <section className="space-y-2">
            <h2 className="font-medium">Response</h2>
            <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
              {JSON.stringify(response, null, 2)}
            </pre>
          </section>
        </CardContent>
      </Card>
    </main>
  )
}
