import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { client, listSavedGames } from '../games/game-api'

const standing = z.object({
  playerId: z.string(),
  games: z.number(),
  wins: z.number(),
  rank: z.number(),
  points: z.number(),
  rate: z.number(),
  score: z.number(),
  average: z.number(),
})
const base = z.object({
  id: z.string(),
  alias: z.string(),
  name: z.string(),
  city: z.string(),
})
const profile = base.extend({ clubId: z.string(), stats: standing })
const club = base.extend({
  description: z.string(),
  ownerId: z.string().default(''),
})
const event = z.object({
  id: z.string(),
  clubId: z.string(),
  kind: z.enum(['ratings', 'tournaments']),
  name: z.string(),
  method: z.enum(['weighted', 'sum', 'average']),
  minimum: z.number(),
  rounds: z.number(),
  roster: z.array(z.string()),
  standings: z.array(standing),
})
const directory = z.object({
  players: z.array(profile),
  clubs: z.array(club),
  events: z.array(event),
})
export type Directory = z.infer<typeof directory>
export type Profile = z.infer<typeof profile>
export type Club = z.infer<typeof club>
export type Competition = z.infer<typeof event>
export type Section = 'players' | 'clubs' | 'ratings' | 'tournaments'
export const titles = {
  players: 'Игроки',
  clubs: 'Клубы',
  ratings: 'Рейтинги',
  tournaments: 'Турниры',
}
export const methods = {
  weighted: 'Баллы × доля побед',
  sum: 'Сумма баллов',
  average: 'Средний балл',
}
export const fmt = (value: number) =>
  value.toLocaleString('ru-RU', { maximumFractionDigits: 4 })
export function useDirectory() {
  return useQuery({
    queryKey: ['directory'],
    queryFn: async ({ signal }) => {
      const result = await client.GET('/api/v1/directory', { signal })
      if (!result.data) throw Error('Не удалось загрузить каталог')
      return directory.parse(result.data)
    },
  })
}
export function useGames() {
  return useQuery({
    queryKey: ['games'],
    refetchInterval: /^\/(admin\/)?tournaments\/[^/]+\/(games|results)/.test(
      location.pathname,
    )
      ? 30000
      : false,
    queryFn: ({ signal }) => listSavedGames(signal),
  })
}
export function matchPlayer(p: Profile, query: string) {
  const key = query.toLowerCase().trim()
  return key.startsWith('@')
    ? p.alias.startsWith(key.slice(1))
    : p.name.toLowerCase().includes(key) || p.alias.includes(key)
}
export function eventLink(e: Competition) {
  return '/' + e.kind + '/' + e.id
}
export async function save(
  kind: Section,
  form: FormData,
  record?: Club | Profile | Competition,
  adminOverride = false,
) {
  const value = (k: string) => String(form.get(k) ?? '').trim()
  const fields = {
    id: record?.id,
    adminOverride,
    name: value('name'),
    alias: value('alias'),
    city: value('city'),
  }
  if (kind === 'players' || kind === 'clubs') {
    const result =
      kind === 'players'
        ? await client.POST('/api/v1/players', {
            body: { ...fields, clubId: value('clubId') },
          })
        : await client.POST('/api/v1/clubs', {
            body: { ...fields, description: value('description') },
          })
    if (!result.data?.alias)
      throw Error(result.error?.message || 'Проверьте ник и адрес')
    return '/' + kind + '/' + result.data.alias
  }
  const result = await client.POST('/api/v1/events', {
    body: {
      id: record?.id,
      kind,
      name: fields.name,
      clubId: value('clubId'),
      minimum: Number(value('minimum')),
      method: value('method') || 'sum',
    },
  })
  if (!result.data?.id)
    throw Error(result.error?.message || 'Не удалось создать событие')
  return '/' + kind + '/' + result.data.id
}

export function personalClub(
  data: Directory | undefined,
  user: { id: string; clubId: string },
) {
  if (!user.id) return undefined
  return (
    data?.clubs.find((c) => c.id === user.clubId) ??
    data?.clubs.find((c) => c.ownerId === user.id)
  )
}
