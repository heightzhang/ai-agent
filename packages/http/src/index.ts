import { BizCode, buildFailure, type ApiResponse } from '@repo/contracts'
import { z } from 'zod'

export type HttpQuery = Record<string, string | number | boolean | undefined>

export interface HttpGetOptions {
  query?: HttpQuery
  init?: Omit<RequestInit, 'method' | 'body'>
}

export interface HttpPostOptions {
  init?: Omit<RequestInit, 'method' | 'body'>
}

const metaSchema = z.object({
  requestId: z.string(),
  timestamp: z.string(),
})

const envelopeSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), data: z.unknown(), meta: metaSchema }),
  z.object({
    ok: z.literal(false),
    error: z.object({
      code: z.enum(BizCode),
      message: z.string(),
      details: z.unknown().optional(),
    }),
    meta: metaSchema,
  }),
])

export function createHttp(resolveBaseURL: () => string) {
  async function request<TData>(
    method: 'GET' | 'POST',
    path: string,
    options?: HttpGetOptions & { payload?: unknown },
  ): Promise<ApiResponse<TData>> {
    const url = new URL(path, resolveBaseURL())
    for (const [key, value] of Object.entries(options?.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }

    const headers = new Headers(options?.init?.headers)
    if (method === 'POST' && !headers.has('content-type')) {
      headers.set('content-type', 'application/json')
    }
    const init: RequestInit = {
      ...options?.init,
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(options?.payload) : undefined,
    }

    let response: Response
    try {
      response = await fetch(url, init)
    } catch (error) {
      const timedOut =
        error instanceof DOMException && error.name === 'TimeoutError'
      if (!(error instanceof TypeError) && !timedOut) throw error

      console.error('API transport failed', error)
      return buildFailure(
        {
          code: timedOut
            ? BizCode.SYSTEM_UPSTREAM_TIMEOUT
            : BizCode.SYSTEM_INTERNAL_ERROR,
          message: timedOut ? 'API request timed out' : 'API request failed',
        },
        { requestId: 'unavailable', timestamp: new Date().toISOString() },
      )
    }

    const result: ApiResponse<TData> = await response.json()
    envelopeSchema.parse(result)
    if (!response.ok && result.ok) {
      throw new Error(`Unexpected success response for HTTP ${response.status}`)
    }
    return result
  }

  return {
    get<TData>(path: string, options?: HttpGetOptions) {
      return request<TData>('GET', path, options)
    },
    post<TRequest, TData>(
      path: string,
      payload: TRequest,
      options?: HttpPostOptions,
    ) {
      return request<TData>('POST', path, { ...options, payload })
    },
  }
}
