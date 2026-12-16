'use client'

import { Button } from '@repo/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card'
import { Input } from '@repo/ui/input'
import { Label } from '@repo/ui/label'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getClientHealth } from './health.api'
import { postClientPing } from './ping.api'

const HEALTH_QUERY_KEY = ['system-health'] as const

export function ClientPingDemo() {
  const queryClient = useQueryClient()
  const [name, setName] = useState('client-web')
  const health = useQuery({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: getClientHealth,
  })
  const ping = useMutation({
    mutationFn: postClientPing,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: HEALTH_QUERY_KEY,
        exact: true,
      })
    },
  })

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>TanStack Query verification</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <section aria-label="Health query" className="space-y-3">
            <h2 className="font-medium">GET /health</h2>
            <p role="status">
              {health.isPending
                ? 'Loading...'
                : health.isFetching
                  ? 'Refreshing...'
                  : health.isError
                    ? 'Error'
                    : 'Success'}
            </p>
            {health.isError && <p role="alert">{health.error.message}</p>}
            <Button
              disabled={health.isFetching}
              onClick={() => void health.refetch()}
            >
              Refetch health
            </Button>
            {health.data && (
              <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
                {JSON.stringify(health.data, null, 2)}
              </pre>
            )}
          </section>
          <section aria-label="Ping mutation" className="space-y-3">
            <h2 className="font-medium">POST /rpc/system/ping</h2>
            <Label htmlFor="query-ping-name">Ping name</Label>
            <Input
              id="query-ping-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Button
              disabled={ping.isPending}
              onClick={() => ping.mutate({ name })}
            >
              Send ping
            </Button>
            <p role="status">
              {ping.isPending
                ? 'Sending...'
                : ping.isError
                  ? 'Error'
                  : ping.isSuccess
                    ? 'Success'
                    : 'Ready'}
            </p>
            {ping.isError && <p role="alert">{ping.error.message}</p>}
            {ping.data && (
              <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
                {JSON.stringify(ping.data, null, 2)}
              </pre>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  )
}
