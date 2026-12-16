import { buildSuccess, type OrderDetailResponse } from '@repo/contracts'
import { Hono } from 'hono'
import type { ApiEnv } from '../../env'
import { createMeta } from '../../lib/meta'

const orderRoute = new Hono<{ Bindings: ApiEnv }>().get('/detail', (c) => {
  const data = {
    id: 'demo-order',
    status: 'paid',
    total: 99,
    currency: 'CNY',
  } satisfies OrderDetailResponse
  return c.json(buildSuccess(data, createMeta()))
})

export default orderRoute
