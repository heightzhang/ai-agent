import { getHealth } from '../../api/system/health.api'
import { requireApiSuccess } from '../require-success'

export async function getClientHealth() {
  return requireApiSuccess(await getHealth())
}
