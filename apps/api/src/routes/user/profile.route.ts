import { buildSuccess, type UserProfileResponse } from '@repo/contracts'
import { Hono } from 'hono'
import type { ApiEnv } from '../../env'
import { createMeta } from '../../lib/meta'

const userRoute = new Hono<{ Bindings: ApiEnv }>().get('/profile', (c) => {
  const data = {
    id: 'demo-user',
    name: 'Demo User',
    email: 'demo@example.com',
  } satisfies UserProfileResponse
  return c.json(buildSuccess(data, createMeta()))
})

export default userRoute
