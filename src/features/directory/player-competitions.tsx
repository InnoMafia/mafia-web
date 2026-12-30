import { TournamentCard } from './tournament-card'
import './player-competitions.css'
import { ChartColumn, ChevronRight, Trophy } from '@/components/icons'
import { useMemo } from 'react'
import {
  type Competition,
  type Directory,
  type Profile,
  eventLink,
  titles,
} from './api'
import { type GameSummary } from '../games/game-api'
import { points } from '../games/player-results'
import { Panel } from './cards'
import { EventLogo } from './event-logo'
import { participates } from './catalog-model'

export function playerEvents(d: Directory, games: GameSummary[], id: string) {
  const played = new Set<string>()
  for (const g of games) {
    if (
      g.eventId &&
      g.outcome &&
      !g.excluded &&
      g.players.some((p) => p.playerId === id)
    )
      played.add(g.eventId)
  }
  const clubs = new Map(d.clubs.map((c) => [c.id, c]))
  return d.events
    .filter((e) => participates(e, id, played.has(e.id)))
    .map((e) => ({
      event: e,
      club: clubs.get(e.clubId),
      result: e.standings.find(
        (r) => r.playerId === id && r.games > 0 && r.rank > 0,
      ),
    }))
    .sort(({ event: a }, { event: b }) => {
      if (a.closed !== b.closed) return Number(a.closed) - Number(b.closed)
      if (!a.startDate || !b.startDate)
        return Number(!!b.startDate) - Number(!!a.startDate)
      return a.startDate.localeCompare(b.startDate) * (a.closed ? -1 : 1)
    })
}

const kinds: Competition['kind'][] = ['ratings', 'tournaments']

export function PlayerCompetitions({
  d,
  games,
  p,
  home = false,
}: {
  d: Directory
  games?: GameSummary[]
  p: Profile
  home?: boolean
}) {
  const entries = useMemo(
    () =>
      playerEvents(d, games ?? [], p.id).filter(
        ({ event }) => !home || !event.closed,
      ),
    [d, games, p.id, home],
  )
  if (!entries.length) return null
  return (
    <div className="profile-competitions">
      {kinds.map((kind) => {
        const cup = kind === 'tournaments'
        const list = entries.filter((row) => row.event.kind === kind)
        if (!list.length) return null
        return (
          <Panel
            key={kind}
            title={home ? (cup ? 'Мои турниры' : 'Мои рейтинги') : titles[kind]}
            icon={cup ? Trophy : ChartColumn}
            action={
              home && list.length <= 3 ? null : (
                <a
                  className="profile-all"
                  aria-label={cup ? 'Все турниры' : 'Все рейтинги'}
                  href={'/players/' + p.alias + '/' + kind}
                >
                  Все <ChevronRight aria-hidden />
                </a>
              )
            }
          >
            {list.slice(0, 3).map(({ event, club, result }) => {
              if (cup) {
                return (
                  <TournamentCard
                    key={event.id}
                    event={event}
                    club={club}
                    embedded
                  >
                    {result && (
                      <div className="tournament-score">
                        <span>{result.rank} место</span>
                        <span>{points.format(result.score)} б.</span>
                      </div>
                    )}
                  </TournamentCard>
                )
              }
              return (
                <a
                  key={event.id}
                  href={eventLink(event)}
                  className="deck-line profile-event"
                >
                  <EventLogo event={event} />
                  <span className="profile-event-title">
                    <b>{event.name}</b>
                    {club && <span className="club-alias">@{club.alias}</span>}
                  </span>
                  {(result || event.closed) && (
                    <span className="deck-value">
                      {result ? (
                        <>
                          <b>{result.rank} место</b>
                          <small>{points.format(result.score)} б.</small>
                        </>
                      ) : event.closed ? (
                        <small>Завершён</small>
                      ) : null}
                    </span>
                  )}
                  <ChevronRight size={15} aria-hidden />
                </a>
              )
            })}
          </Panel>
        )
      })}
    </div>
  )
}
