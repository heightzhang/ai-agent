import { zValidator } from '@hono/zod-validator'
import {
  BizCode,
  PingRequestSchema,
  buildFailure,
  buildSuccess,
  type PingResponse,
} from '@repo/contracts'
import { Hono } from 'hono'
import { z } from 'zod'
import { getApiEnv, type ApiEnv } from '../../env'
import { createMeta } from '../../lib/meta'

const pingRoute = new Hono<{ Bindings: ApiEnv }>().post(
  '/',
  zValidator('json', PingRequestSchema, (result, c) => {
    if (!result.success) {
      const error = {
        code: BizCode.COMMON_INVALID_REQUEST,
        message: 'Invalid request payload',
        details: z.flattenError(result.error),
      }
      return c.json(buildFailure(error, createMeta()), 400)
    }
  }),
  (c) => {
    const env = getApiEnv(c.env)
    const payload = c.req.valid('json')
    const data = {
      service: 'api',
      message: `pong, ${payload.name}`,
      env: env.APP_ENV,
    } satisfies PingResponse
    return c.json(buildSuccess(data, createMeta()))
  },
)

export default pingRoute
