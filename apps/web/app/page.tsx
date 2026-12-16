import type { PingRequest } from '@repo/contracts'
import Link from 'next/link'
import { connection } from 'next/server'
import { Button } from '@repo/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/card'
import { Input } from '@repo/ui/input'
import { Label } from '@repo/ui/label'
import { Separator } from '@repo/ui/separator'
import { TailwindDemo } from '@repo/ui/tailwind-demo'
import { getWebServerEnv } from '../src/env.server'
import { postPing } from '../src/api/system/ping.api'
import { ClientEnvPanel } from './env-panel'

const pingPayload: PingRequest = { name: 'web' }

const verificationLinks = [
  '/verify/query',
  '/verify/http',
  '/verify/system/health',
  '/verify/system/ping',
  '/verify/catalog/list',
  '/verify/user/profile',
  '/verify/order/detail',
]

export default async function Home() {
  await connection()
  const env = getWebServerEnv()
  const pingResult = await postPing(pingPayload)

  return (
    <>
      <TailwindDemo appName="web" />

      <Card>
        <CardHeader>
          <CardTitle>API route verification</CardTitle>
          <CardDescription>
            Separate pages and request modules for each endpoint.
            Catalog, user, and order responses are mock data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <nav aria-label="API verification" className="flex flex-col gap-2">
            {verificationLinks.map((href) => (
              <Link key={href} href={href} className="underline">
                {href}
              </Link>
            ))}
          </nav>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Environment validation</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <section aria-label="Server environment" className="space-y-2">
            <h2 className="font-medium">Server environment</h2>
            <dl className="text-sm text-content-secondary">
              <dt>APP_ENV</dt>
              <dd>{env.APP_ENV}</dd>
              <dt>API_BASE_URL</dt>
              <dd className="break-all">{env.API_BASE_URL}</dd>
            </dl>
          </section>
          <ClientEnvPanel />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Primitive validation in web</CardTitle>
          <CardDescription>
            This section imports shared Button, Input, Label, Card, and Separator components directly from <code className="rounded bg-white/10 px-2 py-1 text-slate-100">@repo/ui</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-2">
            <Label htmlFor="project-name">Project name</Label>
            <Input id="project-name" placeholder="AI Agent workspace" />
          </div>
          <Separator />
          <div className="flex flex-wrap gap-3">
            <Button>Save draft</Button>
            <Button variant="secondary">Preview</Button>
            <Button variant="outline">Open docs</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>RPC validation</CardTitle>
          <CardDescription>
            Shared request and response types for POST /rpc/system/ping.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h2 className="font-medium">Request</h2>
              <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
                {JSON.stringify(pingPayload, null, 2)}
              </pre>
            </div>
            <div className="space-y-2">
              <h2 className="font-medium">Response</h2>
              <pre className="overflow-x-auto rounded-xl bg-surface-canvas p-4 text-sm">
                {JSON.stringify(pingResult, null, 2)}
              </pre>
            </div>
          </div>
          <Separator />
          <p>
            {pingResult.ok
              ? pingResult.data.message
              : `${pingResult.error.code}: ${pingResult.error.message}`}
          </p>
        </CardContent>
      </Card>
    </>
  )
}