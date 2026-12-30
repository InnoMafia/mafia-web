import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock3,
} from '@/components/icons'
import type { ReactNode } from 'react'
import { playerResults } from '../games/player-results'
import { RoleIcon } from '../judge/role-icon'
import { roleLabels } from '../judge/game-state'
import type { Directory, Profile } from './api'
import { Panel } from './cards'
import { PlayerSectionTitle } from './player-sections'

type Results = ReturnType<typeof playerResults>
const signed = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 3,
  signDisplay: 'exceptZero',
})
const date = new Intl.DateTimeFormat('ru', { month: 'short', day: 'numeric' })
const fullDate = new Intl.DateTimeFormat('ru', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})
const time = new Intl.DateTimeFormat('ru', {
  hour: '2-digit',
  minute: '2-digit',
})
function gameDate(createdAt?: string) {
  const stamp = Date.parse(createdAt ?? '')
  return Number.isFinite(stamp) ? new Date(stamp) : null
}

function GameRows({
  results,
  events,
}: {
  results: Results
  events: Map<string, string>
}) {
  return results.map(({ game, role, won, points, elo }) => {
    const played = gameDate(game.createdAt)
    const outcome =
      game.outcome === 'draw' ? 'Ничья' : won ? 'Победа' : 'Поражение'
    const name =
      game.eventName || events.get(game.eventId) || 'Игра № ' + game.number
    return (
      <a
        key={game.id}
        className="deck-line deck-game"
        href={'/games/' + game.id}
      >
        <span className="game-number">№ {game.number}</span>
        <b
          className="game-name"
          title={[name, game.clubName].filter(Boolean).join(' · ')}
        >
          {name}
          {game.archived && <small>В архиве</small>}
        </b>
        <time
          dateTime={played?.toISOString()}
          title={played ? fullDate.format(played) : undefined}
        >
          {played ? (
            <>
              {date.format(played).replace('.', '')}{' '}
              <span>{time.format(played)}</span>
            </>
          ) : (
            '—'
          )}
        </time>
        <span className="game-role" data-role={role} title={roleLabels[role]}>
          <span aria-hidden>
            <RoleIcon role={role} />
          </span>
          <b>{roleLabels[role]}</b>
        </span>
        <span
          className="game-verdict"
          data-result={game.outcome === 'draw' ? 'draw' : won ? 'win' : 'loss'}
        >
          {outcome}
        </span>
        <b className="deck-value" data-sign={Math.sign(points)}>
          <span className="sr-only">Баллы </span>
          {signed.format(points)}
          {elo && (
            <small className="elo-line" data-sign={Math.sign(elo.delta)}>
              {signed.format(elo.delta)} Elo
            </small>
          )}
        </b>
        <ChevronRight size={16} aria-hidden />
      </a>
    )
  })
}

function eventNames(d: Directory) {
  return new Map(d.events.map((e) => [e.id, e.name]))
}
export function PlayerHistory({
  d,
  results,
  title,
  action,
  allLink,
}: {
  d: Directory
  results: Results
  title: string
  action?: ReactNode
  allLink?: string
}) {
  return (
    <Panel
      title={title}
      icon={Clock3}
      action={
        allLink ? (
          <a href={allLink} className="profile-all">
            Все игры <ArrowRight aria-hidden />
          </a>
        ) : (
          action
        )
      }
    >
      <GameRows results={results} events={eventNames(d)} />
      {!results.length && (
        <p className="deck-empty">Нет завершённых игр за этот период</p>
      )}
    </Panel>
  )
}

export function AllPlayerGames({
  p,
  d,
  results,
}: {
  p: Profile
  d: Directory
  results: Results
}) {
  const days = new Map<string, Results>()
  const events = eventNames(d)
  for (const result of results) {
    const played = gameDate(result.game.createdAt)
    const day = played ? fullDate.format(played) : 'Без даты'
    const list = days.get(day) ?? []
    list.push(result)
    days.set(day, list)
  }
  return (
    <>
      <PlayerSectionTitle p={p} title="Все игры" count={results.length} />
      {Array.from(days, ([day, list]) => {
        const wins = list.filter((r) => r.won).length
        const total = list.reduce((sum, r) => sum + r.points, 0)
        return (
          <details className="app-panel player-day" open key={day}>
            <summary>
              <b>{day}</b>
              <span title="Победы / игры">
                <span className="sr-only">Победы </span>
                {wins}/{list.length}
              </span>
              <b className="deck-value" data-sign={Math.sign(total)}>
                {signed.format(total)}
              </b>
              <ChevronDown size={16} aria-hidden />
            </summary>
            <GameRows results={list} events={events} />
          </details>
        )
      })}
      {!results.length && <p className="deck-empty">Пока нет игр в зачёте</p>}
    </>
  )
}
