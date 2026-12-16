"use client";

import { getAdminClientEnv } from "../src/env.client";

export function ClientEnvPanel() {
  const env = getAdminClientEnv();

  return (
    <section aria-label="Client environment" className="space-y-2">
      <h2 className="font-medium">Client environment</h2>
      <dl className="text-sm text-content-secondary">
        <dt>NEXT_PUBLIC_APP_ENV</dt>
        <dd>{env.NEXT_PUBLIC_APP_ENV}</dd>
        <dt>NEXT_PUBLIC_API_BASE_URL</dt>
        <dd className="break-all">{env.NEXT_PUBLIC_API_BASE_URL}</dd>
      </dl>
    </section>
  );
}
