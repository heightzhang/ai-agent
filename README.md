# Turborepo starter

This Turborepo starter is maintained by the Turborepo core team.

## Using this example

Run the following command:

```sh
npx create-turbo@latest
```

## What's inside?

This Turborepo includes the following packages/apps:

### Apps and Packages

- `api`: a [Hono](https://hono.dev/) API running on Cloudflare Workers; see its [README](./apps/api/README.md)
- `admin`: a [Next.js](https://nextjs.org/) app
- `web`: another [Next.js](https://nextjs.org/) app
- `@repo/ui`: a React component library and Tailwind v4 theme shared by `web` and `admin`
- `@repo/http`: shared GET/POST transport for web and admin
- `@repo/eslint-config`: `eslint` configurations (includes `@next/eslint-plugin-next` and `eslint-config-prettier`)
- `@repo/typescript-config`: `tsconfig.json`s used throughout the monorepo

Each package/app is 100% [TypeScript](https://www.typescriptlang.org/).

### Utilities

This Turborepo has some additional tools already setup for you:

- [TypeScript](https://www.typescriptlang.org/) for static type checking
- [ESLint](https://eslint.org/) for code linting
- [Prettier](https://prettier.io) for code formatting

### Shared dependency versions

Shared versions of Next.js, React, React DOM, their type packages, Node.js types,
ESLint, and TypeScript are managed in the default `catalog` in
[pnpm-workspace.yaml](./pnpm-workspace.yaml). Apps, shared packages, and the root
package reference these versions with `"catalog:"` in their dependency manifests.
Internal packages continue to use `"workspace:*"`.

### Shared contracts

`@repo/contracts` exports shared API types, Zod schemas, and response helpers
from [packages/contracts/src/index.ts](./packages/contracts/src/index.ts).
Definitions are grouped under `common/`, `system/`, `catalog/`, `user/`, and
`order/`. Consumers declare `"@repo/contracts": "workspace:*"` and keep importing
from `@repo/contracts`. Run `pnpm --filter @repo/contracts check-types` to validate it.

The web homepage calls `POST /rpc/system/ping` through the shared HTTP facade
from a Server Component, alongside the existing UI demo. Run both web and API
with `pnpm dev` to see the request and response. Set `API_BASE_URL` as described
below; there is no fallback address in page code. An unreachable API surfaces
as a logged failure envelope. Invalid configuration or malformed responses
remain explicit errors rather than being classified as timeouts.

API handlers are grouped by domain in `apps/api/src/routes/`, with a central
mounting entry. Web separates its HTTP facade and per-endpoint requests in
`apps/web/src/api/` from five `/verify/...` pages linked from the homepage.
Catalog, user, and order endpoints are mock demonstrations only.
Run `pnpm test:api` against a running local API for route/contract regressions;
see the [API README](./apps/api/README.md) for paths and isolated-port testing.

### Environment configuration

Web and admin each validate two separate sets of variables with Zod:

| Variables                                         | Read by                        | Purpose                                 |
| ------------------------------------------------- | ------------------------------ | --------------------------------------- |
| `APP_ENV`, `API_BASE_URL`                         | `src/env.server.ts`            | Server-side environment and API address |
| `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_API_BASE_URL` | `src/env.client.ts`            | Public browser configuration            |
| `APP_ENV`                                         | API `src/env.ts`, from `c.env` | Worker environment                      |

`APP_ENV` accepts `development`, `test`, or `production`. API addresses must be
absolute HTTP(S) URLs. Missing or invalid values fail validation rather than
silently using another environment. Server readers are protected by
`server-only`; never put secrets in `NEXT_PUBLIC_*`.

For a fresh checkout, copy the examples before starting development:

```sh
cp apps/web/.env.example apps/web/.env.development
cp apps/admin/.env.example apps/admin/.env.development
cp apps/api/.dev.vars.example apps/api/.dev.vars
pnpm dev
```

Both homepages show server and client configuration. Web also calls the API,
whose health and ping responses include `data.env`. Only these known,
non-secret configuration fields are displayed; do not extend the panels with
credentials or tokens.

For local integration mode, create `apps/web/.env.test` and
`apps/admin/.env.test` with:

```dotenv
APP_ENV=test
API_BASE_URL=http://127.0.0.1:8788
NEXT_PUBLIC_APP_ENV=test
NEXT_PUBLIC_API_BASE_URL=http://localhost:8788
```

Create `apps/api/.dev.vars.test` containing `APP_ENV=test`. Stop the development
command before running `pnpm dev:test`: the frontends keep ports 3000/3006 and
the test Worker runs on 8788. Node explicitly loads `.env.test` before Next.js
starts; **do not set `NODE_ENV=test` for Next dev/build**. `APP_ENV` describes
the business environment, whereas `NODE_ENV` is controlled by Next.js.
Existing process environment variables take precedence over env files.

For production, set all four Next.js variables in the deployment platform
(or ignored `.env.production` files) before building, and deploy the Worker
with `pnpm --filter @repo/api exec wrangler deploy --env production`. Browser
`NEXT_PUBLIC_*` values are compiled into the bundle and require a rebuild to
change. Server and public API URLs may differ. Never use example domains as
real production endpoints.

Wrangler declares each environment's non-secret `APP_ENV` in
`apps/api/wrangler.jsonc`. Local `.dev.vars.<environment>` files override
bindings for that named environment; without one, `.dev.vars` may be used.
For local production-mode checks, create `.dev.vars.production` containing
`APP_ENV=production` so the development override cannot leak into that mode.
Regenerate Worker types after configuration changes:
`pnpm --filter @repo/api run cf-typegen`.

Real `.env*` and `.dev.vars*` files are ignored; only `.example` templates are
committed. Turbo declares all four keys through `globalEnv`, and build inputs
include env files so configuration changes invalidate the cache.

Run `pnpm test:env` for focused validation of all three apps.

### Shared HTTP requests

Web and admin each expose `src/http.ts`, backed by `@repo/http`. Existing web
`*.api.ts` modules keep their public functions and contract types; pages do not
construct URLs, headers, or JSON bodies. The API still exports `AppType` for
consumers that prefer Hono RPC, but these HTTP functions now use explicit shared
request/response contracts instead of RPC-inferred paths.

```ts
import type { PingRequest, PingResponse } from "@repo/contracts";
import { http } from "./http";

http.get("/health", {
  query: { source: "web", page: 0, active: false, omitted: undefined },
});
http.post<PingRequest, PingResponse>("/rpc/system/ping", { name: "web" });
```

GET merges query parameters with any query already present in the path, skipping
only `undefined`. POST serializes JSON and defaults `content-type` without
discarding caller headers. `options.init` supports all `HeadersInit` forms,
signals, and standard fetch options, but cannot override the method or body.
No automatic retry, timeout duration, or credential forwarding is added.

Each app's `package.json#imports` selects its environment reader:

- React Server Components use the `react-server` entry, which retains
  `server-only` and reads private `API_BASE_URL` at request time.
- Client Components use the default entry, which only reads explicit
  `NEXT_PUBLIC_*` values. Their server prerender also uses public configuration.

Do not statically import `env.server.ts` into a browser-facing module or remove
its `server-only` guard. The conditional entry prevents it from entering the
client graph; no environment values are read when the HTTP facade is imported.
Standalone Node tests use `--conditions=react-server` for the server entry.

Valid API success/failure envelopes and server metadata are preserved, including
non-2xx business failures. The wrapper validates envelope structure; endpoint
data retains its shared compile-time contract. Recognized network failures are
logged and returned as `SYSTEM.INTERNAL_ERROR` with `requestId=unavailable`.
Only actual `TimeoutError` failures use `SYSTEM.UPSTREAM_TIMEOUT`.
Cancellation, configuration/serialization errors, invalid JSON/envelopes, and
contradictory HTTP success responses still reject explicitly.

Verify browser GET/POST, loading, and business errors at web's `/verify/http`.
Admin's `/verify/http` verifies its server-side facade; both homepages link to
these pages. Existing web `/verify/...` pages continue using Server Components.
The current public demonstration API supports wildcard, non-credentialed CORS
for GET/POST/OPTIONS. Restrict its origins and revisit credentials before adding
authenticated or sensitive endpoints.

Run `pnpm test:http` for focused transport/environment tests. It uses Node's test
runner with `tsx` to resolve source-only TypeScript workspace imports.

### Client query state

Web and admin reference `@tanstack/react-query` through the workspace catalog.
Each app mounts its own client `QueryProvider` in the root layout, using a lazy
`useState` initializer rather than a server-shared module singleton. Query
defaults are one retry and a 30-second stale window. Mutations retain the
library's no-retry default.

Web's `/verify/query` demonstrates automatic `GET /health`, loading/error/success
states, cached data on client-side navigation, and manual refetch. Sending
`POST /rpc/system/ping` successfully invalidates the exact `['system-health']`
query and awaits its refetch before the mutation leaves its pending state.
Failed mutations do not invalidate health. The editable name also allows
validation failures to be tested with blank input.

`src/client-api/system/*.api.ts` delegates to the existing HTTP-backed API
functions. Its `requireApiSuccess` adapter rejects `ok: false` envelopes with
the business code/message, so TanStack Query does not mistake a resolved failure
envelope for success. Configuration, parsing, and other rejected errors continue
to propagate. Successful envelopes retain their server metadata.

The HTTP demo and existing server-rendered verification pages are unchanged;
in particular `/verify/system/health` is still a Server Component. TanStack Query
manages browser state here, not the existing server data-fetching path.
`pnpm test:http` also covers successful and failed query adapters.

### UUIDv7 identifiers

API, web, and admin declare `uuidv7` through the workspace catalog. Generate
identifiers locally where a new business record is created:

```ts
import { uuidv7 } from "uuidv7";

const userId = uuidv7();
const sessionRecordId = uuidv7();
```

These are examples for future records, not an implemented user/session system.
UUIDv7 embeds a millisecond timestamp and is approximately time-ordered, not a
globally increasing sequence across instances or clocks. It is not a secret:
session bearer tokens, refresh-token secrets, and other credentials require a
separate cryptographically secure generation strategy. A record ID must not
replace authorization checks.

This dependency setup does not introduce database tables or migrate existing
IDs. API response `meta.requestId` continues using `crypto.randomUUID()`; mock
business IDs and HTTP's `unavailable` fallback marker are also unchanged.

### Transaction design

The [API transaction guidelines](./apps/api/README.md#transaction-guidelines)
cover ACID, future authentication write boundaries, failure propagation,
concurrent state transitions, and D1's atomic batch semantics and limitations.
This is a conceptual preparation step only: no D1/Drizzle dependency, database
binding, schema, transaction endpoint, or login flow has been added.

### Shared UI

Both Next.js apps import `@repo/ui/theme.css` from their global stylesheet.
It maps the Tailwind v4 semantic colors used by shadcn/ui to the shared brand
palette and includes the shared component sources in Tailwind's scan.

Import Button, Card, Input, Label, and Separator from `@repo/ui/components/<name>`,
for example `import { Button } from "@repo/ui/components/button"`. The
[shadcn/ui](https://ui.shadcn.com/) sources are maintained in
[packages/ui/src/components](./packages/ui/src/components) under the included
[MIT license](./packages/ui/src/components/LICENSE). The starter imports
`@repo/ui/button` and `@repo/ui/card` retain their existing APIs.

Run `pnpm dev:web` and `pnpm dev:admin` and open
`http://localhost:3000` and `http://localhost:3006`. Both homepages link the
**Filter features** label to a search input inside a card. Type `theme` to
filter the list, then click **Clear** to restore it.

To change a shared dependency version, edit its catalog entry and run
`pnpm install` from the repository root to update
[pnpm-lock.yaml](./pnpm-lock.yaml).

### Build

To build all apps and packages, run the following command:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed (recommended):

```sh
cd my-turborepo
turbo build
```

Without global `turbo`, use your package manager:

```sh
cd my-turborepo
npx turbo build
pnpm exec turbo build
pnpm exec turbo build
```

You can build a specific package by using a [filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed:

```sh
turbo build --filter=docs
```

Without global `turbo`:

```sh
npx turbo build --filter=docs
pnpm exec turbo build --filter=docs
pnpm exec turbo build --filter=docs
```

### Develop

To develop all apps and packages, run the following command:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed (recommended):

```sh
cd my-turborepo
turbo dev
```

Without global `turbo`, use your package manager:

```sh
cd my-turborepo
npx turbo dev
pnpm exec turbo dev
pnpm exec turbo dev
```

You can develop a specific package by using a [filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed:

```sh
turbo dev --filter=web
```

Without global `turbo`:

```sh
npx turbo dev --filter=web
pnpm exec turbo dev --filter=web
pnpm exec turbo dev --filter=web
```

### Remote Caching

> [!TIP]
> Vercel Remote Cache is free for all plans. Get started today at [vercel.com](https://vercel.com/signup?utm_source=remote-cache-sdk&utm_campaign=free_remote_cache).

Turborepo can use a technique known as [Remote Caching](https://turborepo.dev/docs/core-concepts/remote-caching) to share cache artifacts across machines, enabling you to share build caches with your team and CI/CD pipelines.

By default, Turborepo will cache locally. To enable Remote Caching you will need an account with Vercel. If you don't have an account you can [create one](https://vercel.com/signup?utm_source=turborepo-examples), then enter the following commands:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed (recommended):

```sh
cd my-turborepo
turbo login
```

Without global `turbo`, use your package manager:

```sh
cd my-turborepo
npx turbo login
pnpm exec turbo login
pnpm exec turbo login
```

This will authenticate the Turborepo CLI with your [Vercel account](https://vercel.com/docs/concepts/personal-accounts/overview).

Next, you can link your Turborepo to your Remote Cache by running the following command from the root of your Turborepo:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed:

```sh
turbo link
```

Without global `turbo`:

```sh
npx turbo link
pnpm exec turbo link
pnpm exec turbo link
```

## Useful Links

Learn more about the power of Turborepo:

- [Tasks](https://turborepo.dev/docs/crafting-your-repository/running-tasks)
- [Caching](https://turborepo.dev/docs/crafting-your-repository/caching)
- [Remote Caching](https://turborepo.dev/docs/core-concepts/remote-caching)
- [Filtering](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters)
- [Configuration Options](https://turborepo.dev/docs/reference/configuration)
- [CLI Usage](https://turborepo.dev/docs/reference/command-line-reference)
