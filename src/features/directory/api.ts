import {
  appearanceSchema,
  scenery,
  shopKey,
  type Appearance,
} from './appearance-model'
import type { Settings } from './tournament-api'
import { matchesSearch } from '@/lib/search'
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
const profile = base.extend({
  appearance: appearanceSchema,
  elo: z.int().default(1000),
  eloWeek: z.array(z.int()).optional(),
  eloGames: z.int().default(0),
  clubId: z.string(),
  stats: standing,
})
export const clubStyle = shopKey({ none: '', ...scenery })
const club = base.extend({
  clubStyle: clubStyle.catch('none'),
  eloVerified: z.boolean().default(false),
  description: z.string(),
  address: z.string().default(''),
  telegram: z.string().default(''),
  vk: z.string().default(''),
  ownerId: z.string().default(''),
})
const event = z.object({
  cost: z.number().default(0),
  currency: z.string().default(''),
  city: z.string().default(''),
  startDate: z.string().default(''),
  days: z.number().default(0),
  plannedRounds: z.number().default(0),
  closed: z.boolean().default(false),
  id: z.string(),
  clubId: z.string(),
  kind: z.enum(['ratings', 'tournaments']),
  name: z.string(),
  method: z.enum(['weighted', 'sum', 'average']),
  ciEnabled: z.boolean().default(false),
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
export const tieBreakRules =
  'При равном итоге выше игрок с большей суммой допов и ЛХ за вычетом штрафов и технических фолов. Ci учитывается только в итоге. Дальше по порядку сравниваются число побед, число побед Доном или Шерифом и число смертей в первую ночь. При полном равенстве решает жребий. При обновлении страницы он сохраняется.'

export const methods = {
  weighted: 'Баллы × доля побед',
  sum: 'Сумма баллов',
  average: 'Средний балл',
}
export const fmt = (value: number) =>
  value.toLocaleString('ru-RU', { maximumFractionDigits: 4 })
export function participationFee(cost: number, currency: string) {
  const unit = currency.trim()
  const label = /^(rub|руб\.?)$/i.test(unit) ? '₽' : unit
  return [fmt(cost), label].filter(Boolean).join('\u00a0')
}
export function useDirectory() {
  return useQuery({
    queryKey: ['directory'],
    refetchInterval: location.pathname === '/' ? 30000 : false,
    queryFn: async ({ signal }) => {
      const result = await client.GET('/api/v1/directory', { signal })
      if (!result.data) throw Error('Не удалось загрузить каталог')
      return directory.parse(result.data)
    },
  })
}
export function useGames(enabled = true) {
  return useQuery({
    queryKey: ['games'],
    enabled,
    refetchInterval: /^\/(admin\/)?tournaments\/[^/]+\/(games|results)/.test(
      location.pathname,
    )
      ? 30000
      : false,
    queryFn: ({ signal }) => listSavedGames(signal),
  })
}
export function matchPlayer(p: Profile, query: string) {
  return matchesSearch(query, p.name, '@' + p.alias, p.city)
}
export function eventLink(e: Competition) {
  return '/' + e.kind + '/' + e.id
}
export async function save(
  kind: Section,
  form: FormData,
  record?: Club | Profile | Competition,
  adminOverride = false,
  appearance?: Appearance,
  logo?: string,
  settings?: Settings,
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
            body: { ...fields, clubId: value('clubId'), appearance },
          })
        : await client.POST('/api/v1/clubs', {
            body: {
              ...fields,
              logo,
              description: value('description'),
              address: value('address'),
              telegram: value('telegram'),
              vk: value('vk'),
            },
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
      logo,
      tournamentSettings: settings as Record<string, never> | undefined,
      ciEnabled: settings?.CiEnabled ?? form.has('ciEnabled'),
      method: value('method') || 'sum',
    },
  })
  if (!result.data?.id)
    throw Error(result.error?.message || 'Не удалось создать событие')
  return '/' + kind + '/' + result.data.id
}

export function isMember(p: Profile, club: Club) {
  return p.clubId === club.id
}

export function personalClub(
  data: Directory | undefined,
  user: { id: string; clubId: string },
) {
  if (!user.id || !user.clubId) return undefined
  return data?.clubs.find((c) => c.id === user.clubId)
}
