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
import { connection } from 'next/server'
import Link from 'next/link'
import { getAdminServerEnv } from '../src/env.server'
import { ClientEnvPanel } from './env-panel'

export default async function Home() {
  await connection()
  const env = getAdminServerEnv()

  return (
    <>
      <TailwindDemo appName="admin" />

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
          <Link href="/verify/http" className="underline">
            Verify shared HTTP requests
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Admin primitive validation</CardTitle>
          <CardDescription>
            This block checks the same shared primitives in a second app with a slightly different layout and button sizing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-2 md:max-w-md">
            <Label htmlFor="tenant-id">Tenant identifier</Label>
            <Input id="tenant-id" placeholder="team-enterprise-01" />
          </div>
          <Separator />
          <div className="flex flex-wrap gap-3">
            <Button size="sm">Queue sync</Button>
            <Button variant="secondary">Inspect</Button>
            <Button size="lg" variant="outline">Publish changes</Button>
          </div>
        </CardContent>
      </Card>
    </>
  )
}