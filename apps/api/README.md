Install dependencies from the repository root with `pnpm install`.
Run the following commands from `apps/api`.

```sh
pnpm run dev
```

```txt
pnpm run deploy
```

[For generating/synchronizing types based on your Worker configuration run](https://developers.cloudflare.com/workers/wrangler/commands/#types):

```txt
pnpm run cf-typegen
```

This generates `worker-configuration.d.ts`, including Worker runtime globals
such as `crypto` and `console`. The API's `tsconfig.json` loads this file
explicitly. Keep it in version control and regenerate it after changing
`wrangler.jsonc` or upgrading Wrangler.

Check the API types with:

```sh
pnpm run check-types
```

Use the exported `ApiEnv` type for Hono bindings in route modules:

```ts
import type { ApiEnv } from "./env";

const app = new Hono<{ Bindings: ApiEnv }>();
```

This keeps the exported RPC type independent of the ambient Worker declarations.

Environment values are read through `getApiEnv(c.env)` in
[`src/env.ts`](./src/env.ts), not `process.env`. `APP_ENV` must be
`development`, `test`, or `production`; health and ping responses include
the validated value in `data.env`.

`wrangler.jsonc` declares default development bindings and named `test` and
`production` environments. Copy `.dev.vars.example` to `.dev.vars` for local
development. For `pnpm run dev:test`, create `.dev.vars.test` with
`APP_ENV=test` so the default local override does not take precedence.
Use `.dev.vars.production` with `APP_ENV=production` for local checks of the
production environment. Never commit real `.dev.vars*` files or secrets.

`POST /rpc/system/ping` uses `@hono/zod-validator` with the shared
`PingRequestSchema`. Handlers read the parsed (and trimmed) input through
`c.req.valid('json')`. The validation hook preserves HTTP 400 and the standard
`COMMON.INVALID_REQUEST` failure envelope with flattened field errors; malformed
JSON is handled by the existing `HTTPException` error handler.
The hook uses Zod 4's `z.flattenError()` rather than an instance `.flatten()`
method to support the adapter's core error type.

## Route structure

`src/app.ts` initializes Hono, installs global error/404 handlers, mounts the
routes, and exports `AppType`. It does not implement individual endpoints.

```text
src/
  app.ts
  env.ts
  lib/meta.ts
  routes/
    index.ts
    system/health.route.ts
    system/ping.route.ts
    catalog/list.route.ts
    user/profile.route.ts
    order/detail.route.ts
```

[`routes/index.ts`](./src/routes/index.ts) chains every `.route()` call before
exporting the complete route instance. `AppType` uses that instance so Hono RPC
consumers retain all nested paths and validated input types.
Route handlers reuse `createMeta()` from [`lib/meta.ts`](./src/lib/meta.ts).

| Method | Path                | Purpose                 |
| ------ | ------------------- | ----------------------- |
| GET    | `/health`           | Validated Worker health |
| POST   | `/rpc/system/ping`  | Validated ping request  |
| GET    | `/rpc/catalog/list` | Mock catalog list       |
| GET    | `/rpc/user/profile` | Mock user profile       |
| GET    | `/rpc/order/detail` | Mock order detail       |

The three mock endpoints return fixed demonstration data. They do not implement
authentication, persistence, or production business behavior.

Shared contracts mirror these domains under `packages/contracts/src/`.
`common/` holds business codes and response envelopes; each domain owns its
schemas/types. The package root still re-exports every public symbol, preserving
existing `@repo/contracts` imports. The source-only contracts and HTTP packages
use Bundler module resolution and extensionless source imports, matching their
Next.js/Worker consumers rather than referencing nonexistent emitted `.js` files.

Web's `src/http.ts` uses the shared `@repo/http` transport. Its conditional
environment entry keeps private server configuration out of the browser graph.
Each `*.api.ts` maps one endpoint to shared contracts, and each `/verify/...`
page renders its request, response, and outcome. Network failures produce logged
failure envelopes; configuration and malformed-response errors remain explicit.
The homepage retains its existing demos and adds links to:

- `/verify/system/health`
- `/verify/system/ping`
- `/verify/catalog/list`
- `/verify/user/profile`
- `/verify/order/detail`
- `/verify/http` (browser GET/POST; admin also has a server-side HTTP demo)

The current demo endpoints are public and enable wildcard CORS for
GET/POST/OPTIONS, without credential support. This permits browser JSON requests
from the local frontends. Before adding authenticated or sensitive endpoints,
replace this demonstration policy with an explicit allowed-origin policy and
review credential handling.

## Transaction guidelines

This chapter defines rules for future database-backed operations only. The API
does not yet have a D1 binding, Drizzle dependency, database schema, or login
implementation. No transaction behavior is currently implemented or tested.

### Boundaries and ACID

A transaction groups the database writes for one business action: all changes
commit together, or a failure rolls them back together. The intended guarantees
are:

- **Atomicity:** no partially created or updated records.
- **Consistency:** committed data satisfies business invariants, enforced by
  appropriate constraints and conditional writes, not by transactions alone.
- **Isolation:** concurrent operations observe the database's isolation
  guarantees; do not assume every driver provides the same isolation level.
- **Durability:** acknowledged commits survive according to the database's
  persistence guarantees.

Future authentication operations should define these boundaries explicitly:

| Business action | Writes that must succeed or fail together |
| --- | --- |
| Registration | User, email association, password credential |
| Login | Session and initial refresh-token record |
| Refresh-token rotation | Consume the eligible old token, insert its replacement, update session activity |
| Session revocation | Revoke the session and its associated refresh-token records |
| External-account linking | Provider-account association and related email changes |

These are design boundaries, not implemented endpoints or a finalized schema.
Keep all related database writes in the same transaction context. Propagate
failures to the API's error handling; never swallow an error and report success.
Return success and emit success logs only after commit. External effects such
as email or HTTP requests cannot be rolled back by a database transaction:
perform them after commit, or use a transactional outbox when reliable delivery
is required.

### D1 and Drizzle caveats

Do not copy a generic `db.transaction(async (tx) => { ... })` example into a D1
Worker and assume the driver supports interactive transactions. D1 manages
transactions itself and rejects SQL transaction-control statements such as
`BEGIN`, `COMMIT`, `ROLLBACK`, and `SAVEPOINT` through the Worker binding.

For a known set of statements, use `env.DB.batch([...])`: D1 executes prepared
statements in order within one transaction, commits them together, and rolls
back the batch if a statement or commit fails. Do not insert manual transaction
control statements into the batch. If Drizzle is introduced later, verify the
installed D1 adapter's supported batch API and test against D1 rather than
assuming another driver's callback transaction API applies.

A batch is not an interactive JavaScript callback: inspecting a query result
after `await batch(...)` cannot retroactively roll back committed changes.
Likewise, an `UPDATE` matching zero rows is a successful SQL statement, not an
automatic batch failure. Dependent writes must encode their preconditions in
SQL and constraints so an unsuccessful state transition cannot leave partial
business state.

Avoid separate "read eligible token, then update by ID" operations. Use a
conditional state transition that checks eligibility and consumes the token
atomically, inspect its affected rows or `RETURNING` result, and ensure the
replacement record is created only for a successful consumption. Atomic batches
alone do not establish this business rule. Use unique/foreign-key/check
constraints where appropriate; do not rely on an in-memory Worker lock to
coordinate multiple instances.

When persistence is introduced, add integration tests against the local D1
runtime for complete commits, a later-statement failure rolling back earlier
writes, unmet preconditions leaving no dependent records, and concurrent use of
the same token allowing at most one successful rotation. These are future
acceptance criteria, not claims about the current mock API.

References: [D1 batch semantics](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)
and [D1 transaction limitations](https://developers.cloudflare.com/d1/sql-api/sql-statements/#transactions).

## Integration tests

Start a local Worker, then run from the repository root:

```sh
pnpm test:api
```

Tests default to `http://127.0.0.1:8787`. To test an isolated Worker, use separate
terminals from the repository root:

```sh
pnpm --filter @repo/api exec wrangler dev --port 8798 --inspector-port 9248
API_TEST_BASE_URL=http://127.0.0.1:8798 pnpm test:api
```

The suite checks all mounted endpoints against their shared response schemas,
transformed/invalid ping inputs, app-level malformed JSON/404 responses, and
non-credentialed browser CORS/preflight behavior.
`API_TEST_BASE_URL` is only a test-runner setting, not an app environment binding.
