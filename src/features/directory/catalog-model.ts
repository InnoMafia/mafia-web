import { normalizeSearch } from '@/lib/search'
import type { useAccount } from '../access/account'
import { canManageEvent, inAdmin } from '../access/management'
import type { GameSummary } from '../games/game-api'
import {
  type Club,
  type Competition,
  type Directory,
  type Profile,
  type Section,
  methods,
  isMember,
} from './api'

export type CatalogProps = {
  kind: Section
  d: Directory
  games: GameSummary[]
  club?: Club
}
export type Entry = {
  id: string
  name: string
  city: string
  club?: Club
  mine: boolean
  count: number
  games: number
  text: string
} & (
  | { type: 'player'; player: Profile; role?: string }
  | { type: 'club'; club: Club }
  | { type: 'event'; event: Competition }
)

function searchText(name: string, city: string, club?: Club) {
  return normalizeSearch(
    [name, city, club?.name, club && '@' + club.alias]
      .filter(Boolean)
      .join(' '),
  )
}

export function participates(event: Competition, id: string, played: boolean) {
  return (
    !!id &&
    (played ||
      event.roster.includes(id) ||
      event.standings.some((row) => row.playerId === id))
  )
}

export function catalogEntries(
  { kind, d, games, club }: CatalogProps,
  account: ReturnType<typeof useAccount>,
): Entry[] {
  const clubs = new Map(d.clubs.map((c) => [c.id, c]))
  if (kind === 'players') {
    const admins = new Set(
      account.entries
        .filter(
          (e) =>
            e.scope === 'club' && e.target === club?.id && e.role === 'judge',
        )
        .map((e) => e.playerId),
    )
    if (club) {
      for (const grant of account.grants) {
        if (
          grant.scope === 'club' &&
          grant.target === club.id &&
          grant.playerId
        )
          admins.add(grant.playerId)
      }
    }
    return d.players
      .filter((p) => !club || isMember(p, club))
      .map((p) => {
        const team = club ?? clubs.get(p.clubId)
        return {
          type: 'player',
          player: p,
          club: team,
          id: p.id,
          name: p.name,
          city: p.city.trim(),
          count: 0,
          games: p.stats.games,
          mine: false,
          text: normalizeSearch(p.name + ' @' + p.alias),
          role:
            club?.ownerId === p.id
              ? 'Руководитель'
              : admins.has(p.id)
                ? 'Админ клуба'
                : undefined,
        }
      })
  }
  if (kind === 'clubs') {
    const sizes = new Map<string, number>()
    for (const { clubId } of d.players)
      if (clubId) sizes.set(clubId, (sizes.get(clubId) ?? 0) + 1)
    return d.clubs
      .filter((c) => !inAdmin || account.clubs[c.id])
      .map((c) => {
        return {
          type: 'club',
          club: c,
          name: c.name,
          id: c.id,
          city: c.city.trim(),
          games: 0,
          count: sizes.get(c.id) ?? 0,
          mine: !!account.id && c.id === account.clubId,
          text: searchText(c.name, c.city, c),
        }
      })
  }
  const played = new Map<string, Set<string>>()
  const counts = new Map<string, number>()
  for (const g of games) {
    if (!g.eventId || g.excluded || !g.outcome) continue
    counts.set(g.eventId, (counts.get(g.eventId) ?? 0) + 1)
    const ids = played.get(g.eventId) ?? new Set<string>()
    for (const p of g.players) if (p.playerId) ids.add(p.playerId)
    played.set(g.eventId, ids)
  }
  const entries: Entry[] = []
  for (const e of d.events) {
    if (
      e.kind !== kind ||
      (inAdmin && !canManageEvent(account, e.id)) ||
      (club && e.clubId !== club.id)
    )
      continue
    const team = clubs.get(e.clubId)
    const cup = e.kind === 'tournaments'
    const ids = played.get(e.id) ?? new Set<string>()
    if (!cup) for (const row of e.standings) ids.add(row.playerId)
    const roster = new Set(e.roster)
    const city = cup ? e.city.trim() : (team?.city.trim() ?? '')
    entries.push({
      type: 'event',
      event: e,
      id: e.id,
      name: e.name,
      club: team,
      city,
      mine: participates(e, account.id, ids.has(account.id)),
      count: cup ? roster.size : ids.size,
      games: counts.get(e.id) ?? 0,
      text: searchText(e.name, city, team),
    })
  }
  return entries
}

const facets = ['city', 'club', 'extra'] as const
export type Facet = (typeof facets)[number]
export type Filters = Record<Facet, string[]> & { sort: string }
export const emptyFilters: Filters = { city: [], club: [], extra: [], sort: '' }
type Option = [string, string]
export type Field = {
  key: Facet
  title: string
  placeholder: string
  options: Option[]
}

const monthFormat = new Intl.DateTimeFormat('ru', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const dateFormat = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
export function eventDate(event: Competition) {
  if (!event.startDate) return ''
  const start = new Date(event.startDate)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + Math.max(0, event.days - 1))
  return dateFormat.formatRange(start, end).replace(/\s*г\.$/, '')
}
export function rounds(event: Competition) {
  return Math.max(event.plannedRounds, event.rounds)
}
function dateOf(r: Entry) {
  return r.type === 'event' ? r.event.startDate : ''
}
const collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' })
export function filterFields(
  entries: Entry[],
  kind: Exclude<Section, 'players'>,
  archive: boolean,
  scoped: boolean,
  split: boolean,
) {
  const cities = [...new Set(entries.map((r) => r.city).filter(Boolean))].sort(
    collator.compare,
  )
  const fields: Field[] = [
    {
      key: 'city',
      title: 'Город',
      placeholder: 'Все города',
      options: cities.map((c) => [c, c]),
    },
  ]
  if (kind !== 'clubs' && !scoped) {
    const teams = new Map<string, string>()
    for (const r of entries)
      if (r.club) teams.set(r.club.id, r.club.name + ' · @' + r.club.alias)
    const options = [...teams].sort((a, b) => collator.compare(a[1], b[1]))
    fields.push({
      key: 'club',
      title: 'Клуб',
      placeholder: 'Все клубы',
      options,
    })
  }
  const sort: Option[] = [['name', 'По алфавиту']]
  sort.push(['count', 'Больше игроков'])
  if (kind === 'ratings') sort.push(['games', 'Больше игр'])
  let title: string
  let options: Option[]
  switch (kind) {
    case 'clubs':
      title = 'Состав'
      options = [
        ['small', 'До 29 игроков'],
        ['mid', '30–70 игроков'],
        ['large', 'Более 70 игроков'],
      ]
      break
    case 'ratings':
      title = 'Подсчёт баллов'
      options = Object.entries(methods)
      break
    case 'tournaments': {
      title = 'Месяц'
      const months = new Set(
        entries
          .filter(
            (r) => !split || r.type !== 'event' || r.event.closed === archive,
          )
          .map((r) => dateOf(r).slice(0, 7))
          .filter(Boolean),
      )
      options = [...months]
        .sort()
        .map((m) => [
          m,
          monthFormat
            .format(new Date(m + '-01'))
            .replace(/^./, (s) => s.toUpperCase()),
        ])
      sort.push(
        ['rounds', 'Больше туров'],
        ['reverse', archive ? 'Сначала старые' : 'Сначала поздние'],
      )
    }
  }
  fields.push({ key: 'extra', title, placeholder: title, options })
  return {
    fields,
    sort: {
      title: 'Сортировка',
      placeholder:
        kind === 'tournaments'
          ? archive
            ? 'Сначала новые'
            : 'Ближайшие'
          : 'Сортировка',
      options: sort,
    },
  }
}
export function facetValue(r: Entry, key: Facet) {
  if (key === 'city') return r.city
  if (key === 'club') return r.club?.id ?? 'none'
  if (r.type === 'player') return ''
  if (r.type === 'club')
    return r.count < 30 ? 'small' : r.count <= 70 ? 'mid' : 'large'
  return r.event.kind === 'ratings' ? r.event.method : dateOf(r).slice(0, 7)
}
export function fits(r: Entry, filters: Filters, skip?: Facet) {
  return facets.every(
    (key) =>
      key === skip ||
      !filters[key].length ||
      filters[key].includes(facetValue(r, key)),
  )
}
export function selectEntries(
  entries: Entry[],
  filters: Filters,
  archive: boolean,
) {
  const { sort } = filters
  return entries
    .filter((r) => fits(r, filters))
    .sort((a, b) => {
      if (sort === 'name') return collator.compare(a.name, b.name)
      if (sort === 'count' || sort === 'games') return b[sort] - a[sort]
      if (sort === 'rounds' && a.type === 'event' && b.type === 'event')
        return rounds(b.event) - rounds(a.event)
      const x = dateOf(a),
        y = dateOf(b)
      if (!x || !y) return Number(!!y) - Number(!!x)
      return x.localeCompare(y) * (archive !== (sort === 'reverse') ? -1 : 1)
    })
}
