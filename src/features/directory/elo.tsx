import { comparePlayerElo } from './catalog-model'
import { InfoHint } from '@/components/info-hint'
import { TrendingUp } from '@/components/icons'
import type { GameSummary } from '../games/game-api'
import { playerResults } from '../games/player-results'
import type { Directory, Profile } from './api'
import { Panel } from './cards'
import './elo.css'

const calibration = 10
const score = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
export function EloHint({ player }: { player: Profile }) {
  return (
    <InfoHint label="Как считается Elo">
      Старт — 1000. Калибровка — {Math.min(player.eloGames, calibration)} из{' '}
      {calibration} игр. Учитываем исход и силу команд. Допы и лучший ход за
      вычетом штрафов и технических фолов ограничиваем диапазоном от −1 до +1.
      Разницу со средним за столом умножаем на 4. Изменения округляем до целых,
      сохраняя нулевую сумму за столом. При равных остатках личной оценки выше
      приоритет у большей оценки, затем решает жребий. Ci на Elo не влияет. В
      зачёте участвуют открытые результаты подтверждённых клубов с 10 аккаунтами
      и полным составом ролей.
    </InfoHint>
  )
}

const reasons: Record<string, string> = {
  players: 'нужны 10 разных игроков с аккаунтами',
  roles: 'нужны 6 мирных, Шериф, 2 мафии и Дон',
  club: 'клуб не подтверждён',
  test: 'тестовый турнир',
  hidden: 'результаты скрыты',
  annulled: 'игра аннулирована',
  outcome: 'неизвестный результат',
}
export function EloExclusion({ code }: { code?: string }) {
  return code && reasons[code] ? (
    <p className="mt-3 text-sm text-muted-foreground">
      Вне зачёта Elo · {reasons[code]}
    </p>
  ) : null
}

export function EloHistory({
  p,
  games,
  d,
}: {
  p: Profile
  games: GameSummary[]
  d: Directory
}) {
  const results = playerResults(games, p.id, 0)
    .flatMap(({ elo }) => (elo ? [elo.after] : []))
    .reverse()
  if (!results.length) return null
  const history = [1000, ...results]
  const max = history.reduce((a, b) => Math.max(a, b))
  const min = history.reduce((a, b) => Math.min(a, b))
  const y = (v: number) =>
    max === min ? 35 : 64 - (58 * (v - min)) / (max - min)
  const points = history
    .map((v, i) => [(i * 500) / results.length, y(v)].join(','))
    .join(' ')
  const place =
    p.eloGames >= calibration
      ? 1 + d.players.filter((player) => comparePlayerElo(player, p) < 0).length
      : undefined
  return (
    <Panel
      title="Динамика Elo"
      icon={TrendingUp}
      action={
        <a className="profile-all" href="/players">
          {place
            ? 'Место № ' + place
            : 'Калибровка · ' + p.eloGames + ' / ' + calibration}
        </a>
      }
    >
      <div className="elo-history">
        <strong>{score.format(p.elo)}</strong>
        <svg
          viewBox="0 0 500 70"
          role="img"
          aria-label={'Elo от 1000 до ' + score.format(p.elo)}
          preserveAspectRatio="none"
        >
          <path
            d={'M0 ' + y(1000) + ' H500'}
            stroke="currentColor"
            strokeDasharray="4 5"
            opacity=".3"
          />
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        </svg>
        <span>
          Максимум <b>{score.format(max)}</b>
        </span>
      </div>
    </Panel>
  )
}
