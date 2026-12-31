import { client } from '../games/game-api'
export type Command = {
  action: string
  target?: string
  value?: string
  revision?: number
  before?: string
  reason?: string
}
export async function request(body: Command) {
  const res = await client.POST('/api/v1/admin', { body })
  if (!res.data)
    throw Error(res.error?.message || 'Не удалось выполнить действие')
  return res.data.data
}
