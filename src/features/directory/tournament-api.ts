import type { Breakdown } from './competition-totals'
import { client, type GameSummary } from '../games/game-api'
import type { Directory, Competition } from './api'
export type Stage = {
  Name: string
  Rounds: number
  Count: number
  Factor: number
  Swiss: boolean
  Final: boolean
}
export type Member = {
  ID: string
  Team: string
  Confirmed: boolean
  Paid: boolean
  DQ: boolean
}
type Pair = { A: string; B: string; Soft: boolean }
export type Stream = { Day: number; Table: number; URL: string }
export type Settings = {
  Description: string
  Head: string
  Region: string
  Country: string
  City: string
  Address: string
  Date: string
  Currency: string
  Series: string
  SeriesStage: string
  Social: string
  Stream: string
  Days: number
  Capacity: number
  Cost: number
  Private: boolean
  Teams: boolean
  CiEnabled: boolean
  Test: boolean
  Hidden: boolean
  Streams: Stream[]
}
export type Result = {
  PlayerID: string
  Games: number
  Wins: number
  Rank: number
  Points: number
  Rate: number
  Average: number
  Score: number
}
export type Fixture = {
  ID: string
  Round: number
  Table: number
  Players: string[]
  Started: boolean
  Finished: boolean
  Locked: boolean
}
export type Cup = {
  Version: number
  Settings: Settings
  Members: Member[]
  Stages: Stage[]
  Judges: Record<string, number>
  Pairs: Pair[]
  Closed: boolean
  Fixtures: Fixture[]
  Results: Result[]
  TeamResults: Result[]
  FrozenTotals?: Record<string, Breakdown>
}
export type Props = {
  e: Competition
  d: Directory
  c: Cup
  games: GameSummary[]
  manager: boolean
  org: boolean
  save: (action: string, data?: object) => Promise<boolean>
  name: (id: string) => string
  fail: (msg: string) => void
}
export async function tournament(
  id: string,
  action = 'read',
  version = 0,
  data: object = {},
) {
  const res = await client.POST('/api/v1/tournaments/{event_id}', {
    params: { path: { event_id: id } },
    body: { action, version, data: data as Record<string, never> },
  })
  if (!res.data?.data)
    throw Error(res.error?.message || 'Не удалось загрузить турнир')
  const x = res.data.data as unknown as Cup
  x.Settings.Streams ??= []
  x.Judges ??= {}
  x.Members ??= []
  x.Stages ??= []
  x.Pairs ??= []
  x.Fixtures ??= []
  x.Results ??= []
  x.TeamResults ??= []
  for (const f of x.Fixtures) f.Players ??= []
  x.Fixtures.sort((a, b) => a.Round - b.Round || a.Table - b.Table)
  return x
}
export function identify(d: Directory, token: string) {
  const key = token.trim().toLowerCase()
  const found = d.players.filter(
    (p) =>
      p.name.toLowerCase() === key || '@' + p.alias === key || p.alias === key,
  )
  if (found.length !== 1)
    throw Error('Укажите уникальный @алиас для «' + token + '»')
  return found[0].id
}
export function member(ID: string): Member {
  return { ID, Team: '', Confirmed: true, Paid: false, DQ: false }
}
export function meetings(c: Cup) {
  const pairs = new Map<string, number>()
  for (const f of c.Fixtures)
    f.Players.forEach((id, i) =>
      f.Players.slice(0, i).forEach((pid) => {
        const key = [id, pid].sort().join(':')
        pairs.set(key, (pairs.get(key) || 0) + 1)
      }),
    )
  const hist = new Map<number, number>()
  for (const n of pairs.values()) hist.set(n, (hist.get(n) || 0) + 1)
  return [...hist].sort(([a], [b]) => a - b)
}
