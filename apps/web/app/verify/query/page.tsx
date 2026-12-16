import Link from 'next/link'
import { ClientPingDemo } from '../../../src/client-api/system/client-ping-demo'

export default function QueryPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/" className="underline">
        Back to home
      </Link>
      <ClientPingDemo />
    </main>
  )
}
