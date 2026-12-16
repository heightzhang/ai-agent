import { buildSuccess, type HealthResponse } from '@repo/contracts'
import { Hono } from 'hono'
import { getApiEnv, type ApiEnv } from '../../env'
import { createMeta } from '../../lib/meta'

const healthRoute = new Hono<{ Bindings: ApiEnv }>().get('/', (c) => {
  const env = getApiEnv(c.env)
  const data = { service: 'api', env: env.APP_ENV } satisfies HealthResponse
  return c.json(buildSuccess(data, createMeta()))
})

export default healthRoute
