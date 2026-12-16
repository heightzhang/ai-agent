import type { ApiResponse } from '@repo/contracts'

export function requireApiSuccess<T>(response: ApiResponse<T>) {
  if (!response.ok) {
    throw new Error(`${response.error.code}: ${response.error.message}`)
  }
  return response
}
