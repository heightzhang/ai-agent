import { getApiBaseUrl } from '#http-env'
import { createHttp } from '@repo/http'

export const http = createHttp(getApiBaseUrl)
