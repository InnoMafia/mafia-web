import { Trophy } from '@/components/icons'
import { RoleIcon } from '../judge/role-icon'
import { fmt, type Profile } from './api'
import { PlayerAvatar } from './player-card'
import { type Award, type awardLeaders } from './competition-totals'
import './nominations.css'

const categories = [
  ['mvp', 'MVP'],
  ['sheriff', 'Лучший шериф'],
  ['don', 'Лучший дон'],
  ['civilian', 'Лучший красный'],
  ['mafia', 'Лучший чёрный'],
] as const satisfies readonly [Award, string][]

export function Nominations({
  leaders,
  profiles,
}: {
  leaders: ReturnType<typeof awardLeaders>
  profiles: Map<string, Profile>
}) {
  if (!leaders.size) return null
  return (
    <section className="nominations" aria-label="Номинации">
      {categories.map(([key, label]) => {
        const leader = leaders.get(key)
        const player = leader && profiles.get(leader.playerId)
        return (
          <div key={key} className="app-panel nomination" data-award={key}>
            <div className="nomination-label">
              {key === 'mvp' ? (
                <Trophy aria-hidden size={19} />
              ) : (
                <RoleIcon role={key} />
              )}
              {label}
            </div>
            {leader && player ? (
              <a
                className="nomination-winner"
                href={'/players/' + player.alias}
                title={player.name + ' @' + player.alias}
              >
                <PlayerAvatar player={player} />
                <span data-nick={player.appearance.nicknameColor}>
                  {player.name}
                </span>
                <b title="Допы и ЛХ за вычетом судейских и технических штрафов">
                  {leader.score > 0 ? '+' : ''}
                  {fmt(leader.score / 100)}
                </b>
              </a>
            ) : (
              <span className="nomination-empty">—</span>
            )}
          </div>
        )
      })}
    </section>
  )
}
