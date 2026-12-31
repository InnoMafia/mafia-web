import { useState } from 'react'
import type { Breakdown } from './competition-totals'
import { awardLeaders, playerTotals } from './competition-totals'
import { Nominations } from './nominations'
import type { GameSummary } from '../games/game-api'
import { fmt, type Competition, type Profile } from './api'
import { Person } from './cards'
import './rating-standings.css'

// Match Standing.finish: points in thousandths, win rate in ten-thousandths.
// Round half away from zero, including negative totals.
function weightedScore(points: number, rate: number) {
  const product = Math.round(points * 1000) * Math.round(rate * 10000)
  return (
    (Math.sign(product) * Math.round(Math.abs(product) / 100000)) / 100 || 0
  )
}

type Row = Competition['standings'][number]
type Column = {
  name: string
  title?: string
  scored?: boolean
  get: (row: Row) => number | string
  display?: (v: number) => string
  style?: 'bonus' | 'penalty'
}
export function CompetitionStandings({
  event,
  players,
  games,
  self,
  team = false,
  sortable = false,
  frozenTotals,
}: {
  event: Pick<Competition, 'standings' | 'ciEnabled' | 'method'>
  players: Profile[]
  games: GameSummary[]
  self: string
  team?: boolean
  sortable?: boolean
  frozenTotals?: Record<string, Breakdown>
}) {
  const [sort, setSort] = useState({ key: '№', desc: false })
  const profiles = new Map(players.map((p) => [p.id, p]))
  const totals = frozenTotals
    ? new Map(Object.entries(frozenTotals))
    : playerTotals(games)
  const { method, standings, ciEnabled } = event
  const columns: Column[] = [
    {
      name: '№',
      get: (r) => r.rank,
      display: (v) => String(v).padStart(2, '0'),
    },
    {
      name: team ? 'Команда' : 'Игрок',
      get: (r) => (team ? r.playerId : profiles.get(r.playerId)?.name || '—'),
    },
    { name: 'Игры', get: (r) => r.games },
    { name: 'Победы', get: (r) => r.wins },
    {
      name: 'WR',
      title: 'Доля побед',
      get: (r) => r.rate * 100,
      display: (v) => fmt(v) + '%',
    },
  ]
  if (!team) {
    columns.push(
      {
        name: 'Допы',
        get: (r) => totals.get(r.playerId)?.bonus ?? 0,
        style: 'bonus',
        display: (v) => (v > 0 ? '+' : '') + fmt(v),
      },
      {
        name: 'Штрафы',
        title: 'Минусы судьи и технические штрафы',
        get: (r) => totals.get(r.playerId)?.penalties ?? 0,
        style: 'penalty',
        display: (v) => (v > 0 ? '−' + fmt(v) : '0'),
      },
      {
        name: 'ЛХ',
        title: 'Лучший ход',
        get: (r) => totals.get(r.playerId)?.bestMove ?? 0,
      },
    )
    if (ciEnabled)
      columns.push({ name: 'Ci', get: (r) => totals.get(r.playerId)?.ci ?? 0 })
  }
  columns.push(
    { name: 'Среднее', scored: method === 'average', get: (r) => r.average },
    { name: 'Сумма', scored: method === 'sum', get: (r) => r.points },
    {
      name: 'Сумма × WR',
      scored: method === 'weighted',
      get: (r) =>
        method === 'weighted' ? r.score : weightedScore(r.points, r.rate),
    },
  )
  const order = columns.find((c) => c.name === sort.key) ?? columns[0]
  const rows = sortable
    ? [...standings].sort((a, b) => {
        const x = order.get(a),
          y = order.get(b)
        const diff =
          typeof x === 'number'
            ? x - Number(y)
            : x.localeCompare(String(y), 'ru')
        return (sort.desc ? -diff : diff) || a.rank - b.rank
      })
    : standings
  return (
    <>
      {!team && (
        <Nominations
          leaders={awardLeaders(standings, totals)}
          profiles={profiles}
        />
      )}
      <section className="app-panel deck-panel rating-standings">
        {!rows.length ? (
          <p className="dir-empty">Пока нет результатов</p>
        ) : (
          <div className="dir-table standings-table" data-wide="true">
            <table aria-label={team ? 'Командный зачёт' : 'Таблица'}>
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.name}
                      scope="col"
                      title={col.title}
                      data-scored={col.scored}
                      aria-sort={
                        sortable && order === col
                          ? sort.desc
                            ? 'descending'
                            : 'ascending'
                          : undefined
                      }
                    >
                      {sortable ? (
                        <button
                          className="sort-heading"
                          onClick={() =>
                            setSort({
                              key: col.name,
                              desc:
                                order === col
                                  ? !sort.desc
                                  : col !== columns[1] && col !== columns[0],
                            })
                          }
                        >
                          {col.name}
                        </button>
                      ) : (
                        col.name
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const player = team ? undefined : profiles.get(row.playerId)
                  return (
                    <tr
                      key={row.playerId}
                      data-self={!team && row.playerId === self}
                    >
                      {columns.map((col, i) => {
                        if (i === 1)
                          return (
                            <td
                              key={col.name}
                              className="player-strip"
                              data-background={player?.appearance.background}
                            >
                              {player ? <Person p={player} /> : col.get(row)}
                            </td>
                          )
                        const value = Number(col.get(row))
                        return (
                          <td
                            key={col.name}
                            data-rank={i === 0 ? row.rank : undefined}
                            data-scored={col.scored}
                            className={col.style ? 'rating-extra' : undefined}
                            data-bonus={col.style === 'bonus' && value > 0}
                            data-penalty={col.style === 'penalty' && value > 0}
                          >
                            {(col.display ?? fmt)(value)}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
