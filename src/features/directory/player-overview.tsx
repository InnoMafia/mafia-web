import { Activity } from './activity'
import { playerResults, rate, points } from '../games/player-results'
import { useState } from 'react'
import { PlayerCompetitions } from './player-competitions'
import { ChartNoAxesCombined, UserRound } from 'lucide-react'
import { RoleIcon } from '../judge/role-icon'
import { roleLabels } from '../judge/game-state'
import type { GameSummary } from '../games/game-api'
import type { Directory, Profile } from './api'
import { PlayerHistory } from './player-history'
import { Panel } from './cards'

const roles = ['civilian', 'don', 'mafia', 'sheriff'] as const
const plurals = new Intl.PluralRules('ru')
const gameCount = (n: number) =>
  n +
  ' ' +
  (plurals.select(n) === 'one'
    ? 'игра'
    : plurals.select(n) === 'few'
      ? 'игры'
      : 'игр')

export function PlayerOverview({
  p,
  d,
  games,
  hasGames,
}: {
  hasGames: boolean
  p: Profile
  d: Directory
  games: GameSummary[]
}) {
  const [days, setDays] = useState(0)
  const results = playerResults(games, p.id, days)
  const total = results.length
  const wins = results.filter((r) => r.won).length
  const sum = results.reduce((a, r) => a + r.points, 0)
  return (
    <div className="deck-stack">
      {games.some((g) => !g.excluded && g.createdAt) && (
        <Activity games={games} d={d} playerId={p.id} />
      )}
      <Panel
        title="Основная статистика"
        icon={ChartNoAxesCombined}
        action={
          <div
            className="profile-period"
            role="group"
            aria-label="Период статистики"
          >
            {[0, 30, 7].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={days === n}
                onClick={() => setDays(n)}
              >
                {n ? n + ' дней' : 'Всё время'}
              </button>
            ))}
          </div>
        }
      >
        <dl className="profile-overall">
          {[
            ['Всего игр', total],
            ['Победы', wins],
            ['Винрейт', rate(wins, total)],
            ['Баллы', points.format(sum)],
            ['Средний балл', total ? points.format(sum / total) : '—'],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <section className="profile-roles" aria-label="Статистика по ролям">
        {roles.map((role) => {
          const list = results.filter((r) => r.role === role)
          const n = list.length
          const w = list.filter((r) => r.won).length
          const draws = list.filter((r) => r.game.outcome === 'draw').length
          return (
            <div key={role} className="app-panel profile-role" data-role={role}>
              <span className="role-head">
                <span aria-hidden>
                  {role === 'civilian' ? (
                    <UserRound />
                  ) : (
                    <RoleIcon role={role} />
                  )}
                </span>
                {roleLabels[role]}
                {n > 0 && <small>{gameCount(n)}</small>}
              </span>
              <span className="role-gauge" title="Винрейт">
                <svg aria-hidden viewBox="0 0 128 128">
                  <circle cx="64" cy="64" r="57" />
                  {w > 0 && (
                    <circle
                      cx="64"
                      cy="64"
                      r="57"
                      pathLength="100"
                      strokeDasharray={(100 * w) / n + ' 100'}
                    />
                  )}
                </svg>
                <span>
                  <b>{n ? rate(w, n) : '0%'}</b>
                  <span className="sr-only"> винрейт</span>
                </span>
              </span>
              {n > 0 && (
                <span className="role-record">
                  <b title="Победы" className="role-wins">
                    <span className="sr-only">Победы </span>
                    {w}
                  </b>
                  <span aria-hidden>/</span>
                  <b title="Поражения" className="role-losses">
                    <span className="sr-only">Поражения </span>
                    {n - w - draws}
                  </b>
                  {draws > 0 && (
                    <>
                      <span aria-hidden>/</span>
                      <b title="Ничьи">
                        <span className="sr-only">Ничьи </span>
                        {draws}
                      </b>
                    </>
                  )}
                </span>
              )}
            </div>
          )
        })}
      </section>
      <PlayerCompetitions p={p} d={d} games={games} />
      {total > 0 ? (
        <PlayerHistory
          d={d}
          results={results.slice(0, 4)}
          allLink={'/players/' + p.alias + '/games'}
          title="Последние игры"
        />
      ) : (
        hasGames && (
          <a
            className="profile-all justify-self-end"
            href={'/players/' + p.alias + '/games'}
          >
            Все игры
          </a>
        )
      )}
    </div>
  )
}
