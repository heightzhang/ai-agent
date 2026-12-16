'use client'

import type { ApiResponse, HealthResponse, PingResponse } from '@repo/contracts'
import { Button } from '@repo/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card'
import { Input } from '@repo/ui/input'
import { Label } from '@repo/ui/label'
import Link from 'next/link'
import { useState } from 'react'
import { getHealth } from '../../../src/api/system/health.api'
import { postPing } from '../../../src/api/system/ping.api'

export default function HttpPage() {
  const [name, setName] = useState('web')
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<ApiResponse<
    HealthResponse | PingResponse
  > | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function runRequest(kind: 'health' | 'ping') {
    setPending(true)
    setResult(null)
    setError(null)
    try {
      setResult(await (kind === 'health' ? getHealth() : postPing({ name })))
    } catch (error) {
      if (!(error instanceof Error)) throw error
      console.error('HTTP verification failed', error)
      setError(error.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/" className="underline">
        Back to home
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Browser HTTP verification</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p>
            These requests use the public API URL, not the private server URL.
          </p>
          <Button disabled={pending} onClick={() => runRequest('health')}>
            GET health
          </Button>
          <div className="space-y-2">
            <Label htmlFor="ping-name">Ping name</Label>
            <Input
              id="ping-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Button disabled={pending} onClick={() => runRequest('ping')}>
            POST ping
          </Button>
          <p role="status">
            {pending
              ? 'Loading...'
              : result
                ? result.ok
                  ? 'Success'
                  : `${result.error.code}: ${result.error.message}`
                : 'Ready'}
          </p>
          {error && <p role="alert">{error}</p>}
          {result && (
            <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
              {JSON.stringify(result, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
