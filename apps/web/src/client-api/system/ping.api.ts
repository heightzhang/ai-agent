import type { PingRequest } from '@repo/contracts'
import { postPing } from '../../api/system/ping.api'
import { requireApiSuccess } from '../require-success'

export async function postClientPing(payload: PingRequest) {
  return requireApiSuccess(await postPing(payload))
}
