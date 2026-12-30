import { useMemo, useState, type ReactNode } from 'react'
import {
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
} from '@/components/icons'
import { matchesSearch } from '@/lib/search'
import { playerResults, rate, points } from '../games/player-results'
import type { GameSummary } from '../games/game-api'
import {
  eventLink,
  type Competition,
  type Directory,
  type Profile,
} from './api'
import { EventLogo } from './event-logo'
import { TournamentCard } from './tournament-card'
import { SearchBox } from './catalog-filters'
import { playerEvents } from './player-competitions'
import './player-sections.css'

export function PlayerSectionTitle({
  p,
  title,
  count,
  children,
}: {
  p: Profile
  title: string
  count: number
  children?: ReactNode
}) {
  return (
    <div className="player-section-title">
      <a href={'/players/' + p.alias} aria-label="К профилю">
        <ChevronLeft size={18} aria-hidden />
      </a>
      <h2>{title}</h2>
      <strong>{count}</strong>
      {children}
    </div>
  )
}

function personalResults(
  d: Directory,
  games: GameSummary[],
  id: string,
  kind: Competition['kind'],
) {
  const totals = new Map<
    string,
    { games: number; wins: number; points: number }
  >()
  for (const { game, won, points } of playerResults(games, id, 0)) {
    const row = totals.get(game.eventId) ?? { games: 0, wins: 0, points: 0 }
    row.games++
    if (won) row.wins++
    row.points += points
    totals.set(game.eventId, row)
  }
  return playerEvents(d, games, id)
    .filter(({ event }) => event.kind === kind)
    .map((entry) => {
      const row = entry.result ?? totals.get(entry.event.id)
      const n = row?.games ?? 0
      return { ...entry, count: n, wins: row?.wins ?? 0, total: row?.points }
    })
}

export function PlayerEventsPage({
  d,
  p,
  games,
  kind,
}: {
  d: Directory
  p: Profile
  games: GameSummary[]
  kind: Competition['kind']
}) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('games')
  const cup = kind === 'tournaments'
  const title = cup ? 'Турниры' : 'Рейтинги'
  const rows = useMemo(
    () => personalResults(d, games, p.id, kind),
    [d, games, p.id, kind],
  )
  const visible = rows
    .filter(({ event, club }) =>
      matchesSearch(
        query,
        event.name,
        event.city,
        club?.name ?? '',
        club ? '@' + club.alias : '',
      ),
    )
    .sort((a, b) => {
      if (sort === 'rank')
        return (a.result?.rank ?? Infinity) - (b.result?.rank ?? Infinity)
      if (sort === 'rate')
        return (
          (b.count ? b.wins / b.count : -1) - (a.count ? a.wins / a.count : -1)
        )
      return b.count - a.count
    })
  return (
    <>
      <PlayerSectionTitle p={p} title={title} count={visible.length}>
        <div className="player-tools">
          <SearchBox
            value={query}
            onChange={setQuery}
            label={cup ? 'Поиск по турнирам' : 'Поиск по рейтингам'}
          />
          <label>
            <ChevronsUpDown aria-hidden />
            <select
              aria-label="Сортировка"
              value={sort}
              onChange={(ev) => setSort(ev.target.value)}
            >
              <option value="games">По числу игр</option>
              <option value="rank">По месту</option>
              <option value="rate">По винрейту</option>
            </select>
            <ChevronDown aria-hidden />
          </label>
        </div>
      </PlayerSectionTitle>
      <div className="dir-grid player-results">
        {visible.map(({ event, club, result, count, wins, total }) => {
          const metrics = (
            <dl className="player-metrics">
              <div>
                <dt>Место</dt>
                <dd>{result?.rank ?? '—'}</dd>
              </div>
              <div>
                <dt>Игры</dt>
                <dd>{count}</dd>
              </div>
              <div>
                <dt>Винрейт</dt>
                <dd>{rate(wins, count)}</dd>
              </div>
              <div>
                <dt>Баллы</dt>
                <dd>{total == null ? '—' : points.format(total)}</dd>
              </div>
            </dl>
          )
          if (cup)
            return (
              <TournamentCard event={event} club={club} key={event.id}>
                {metrics}
              </TournamentCard>
            )
          return (
            <a
              key={event.id}
              href={eventLink(event)}
              className="app-panel dir-card player-result"
            >
              <div className="event-main">
                <EventLogo event={event} />
                <div className="event-title">
                  <h3>{event.name}</h3>
                  <div className="player-result-info">
                    {club && <span className="club-alias">@{club.alias}</span>}
                    {event.closed && <small>Завершён</small>}
                  </div>
                </div>
                <ChevronRight size={16} className="event-arrow" aria-hidden />
              </div>
              {metrics}
            </a>
          )
        })}
      </div>
      {!visible.length && (
        <p className="app-panel deck-empty">
          {query
            ? 'Ничего не найдено'
            : cup
              ? 'Пока нет турниров'
              : 'Пока нет рейтингов'}
        </p>
      )}
    </>
  )
}
