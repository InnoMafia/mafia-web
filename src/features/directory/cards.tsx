import './cards.css'
import type { ReactNode } from 'react'
import { Clock3, type LucideIcon } from 'lucide-react'
import { Avatar, useAccount } from '../access/account'
import {
  eventLink,
  type Directory,
  type Club,
  type Profile,
  type Competition,
} from './api'
import { outcomeLabels, roleLabels } from '../judge/game-state'
import { RoleIcon } from '../judge/role-icon'
import type { GameSummary } from '../games/game-api'
import type { Cup, Fixture } from './tournament-api'

export function Panel({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string
  icon: LucideIcon
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="app-panel deck-panel">
      <header>
        <h2>
          <Icon aria-hidden />
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  )
}
export function Person({ p }: { p: Profile }) {
  const u = useAccount()
  return (
    <a
      className="deck-person"
      href={'/players/' + p.alias}
      title={'@' + p.alias}
    >
      <span className="deck-icon" data-color={p.alias.charCodeAt(0) % 5}>
        <Avatar
          scope="player"
          id={p.id}
          fallback={Array.from(p.name)[0]?.toUpperCase()}
        />
      </span>
      {p.name}
      {u.id === p.id && <small>Вы</small>}
    </a>
  )
}
export function ClubMark({ club }: { club: Club }) {
  const initials = club.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase()
  return (
    <span className="club-mark">
      <Avatar scope="club" id={club.id} fallback={initials} />
    </span>
  )
}
const playerForms = new Intl.PluralRules('ru')
export function playerCount(n: number) {
  const form = playerForms.select(n)
  return (
    n + ' ' + (form === 'one' ? 'игрок' : form === 'few' ? 'игрока' : 'игроков')
  )
}

const signed = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 3,
  signDisplay: 'exceptZero',
})
export function History({
  games,
  d,
  id,
  action,
  limit = 5,
  title = 'Последние игры',
}: {
  games: GameSummary[]
  d: Directory
  id?: string
  action?: ReactNode
  limit?: number
  title?: string
}) {
  const played = games
    .flatMap((g) => {
      const player = g.players.find((p) => p.playerId === id)
      return g.outcome && !g.excluded && (!id || player) ? [{ g, player }] : []
    })
    .slice(0, limit)
  return (
    <Panel title={title} icon={Clock3} action={action}>
      {played.map(({ g, player }) => {
        const result = g.outcome && outcomeLabels[g.outcome]
        const name = d.events.find((e) => e.id === g.eventId)?.name
        return (
          <a href={'/games/' + g.id} key={g.id} className="deck-line deck-mini">
            {!player && (
              <span>
                <b>{name || 'Игра без турнира'}</b>
                <small>Игра № {g.number}</small>
              </span>
            )}
            {player && (
              <span className="deck-role">
                {player.role === 'civilian' || player.role === 'unassigned' ? (
                  <i />
                ) : (
                  <RoleIcon role={player.role} />
                )}
                <span>
                  {roleLabels[player.role]}
                  <small>Игра № {g.number}</small>
                </span>
              </span>
            )}
            {!player && <span className="deck-outcome">{result}</span>}
            {player && (
              <b
                className="deck-value"
                data-sign={Math.sign(player.totalPoints)}
              >
                {signed.format(player.totalPoints)}
              </b>
            )}
          </a>
        )
      })}
      {!played.length && <p className="deck-empty">Пока нет завершённых игр</p>}
    </Panel>
  )
}
export function nextSeat(c: Cup, id: string) {
  if (!id || c.Closed) return
  const seats = c.Fixtures.filter((f) => !f.Finished && f.Players.includes(id))
  return seats.find((f) => f.Started) ?? seats[0]
}
export function SeatNumbers({ seat, id }: { seat: Fixture; id: string }) {
  return (
    <div className="deck-numbers">
      <div>
        Стол<b>{String(seat.Table).padStart(2, '0')}</b>
      </div>
      <div>
        Место<b>{String(seat.Players.indexOf(id) + 1).padStart(2, '0')}</b>
      </div>
    </div>
  )
}
export function tableURL(e: Competition, f: Fixture) {
  return eventLink(e) + '/games?round=' + f.Round + '&table=' + f.Table
}
