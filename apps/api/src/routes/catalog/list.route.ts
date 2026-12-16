import { buildSuccess, type CatalogListResponse } from '@repo/contracts'
import { Hono } from 'hono'
import type { ApiEnv } from '../../env'
import { createMeta } from '../../lib/meta'

const catalogRoute = new Hono<{ Bindings: ApiEnv }>().get('/list', (c) => {
  const data = {
    items: [
      { id: 'demo-1', name: 'Route structure demo', category: 'tutorial' },
      { id: 'demo-2', name: 'Shared contracts demo', category: 'tutorial' },
    ],
  } satisfies CatalogListResponse
  return c.json(buildSuccess(data, createMeta()))
})

export default catalogRoute
