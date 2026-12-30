import { matchesSearch, searchPlaceholder } from '@/lib/search'
import { gameControl } from '../access/management'
import { useManagement } from '../access/account'
import { PlayerAvatar } from '../directory/player-card'
import { eventLink, useDirectory, type Competition } from '../directory/api'
import { Dashboard } from './dashboard'
import { useQueryClient } from '@tanstack/react-query'
import { AppNav } from '@/components/app-nav'
import { Popover } from '@base-ui/react/popover'
import { ArrowLeft, NotebookPen, Search } from '@/components/icons'
import { useState } from 'react'
import { RoleIcon } from '../judge/role-icon'
import { isCivilian, outcomeLabels } from '../judge/game-state'
import { DeleteGameButton } from './delete-game-button'
import { judgePath, type GameSummary } from './game-api'
import './home-page.css'

const pointsFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 3,
})

type PlayerResult = GameSummary['players'][number]
const signedFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 3,
  signDisplay: 'exceptZero',
})

function ScoreDetails({
  player,
  ciEnabled,
}: {
  player: PlayerResult
  ciEnabled: boolean
}) {
  const { details, bonus, totalPoints } = player
  if (!details) return null
  const lines: [string, number][] = [
    ['Победа', details.victory],
    ['Лучший ход', details.bestMove],
    ['Доп. баллы', bonus],
    ['Минус судьи', -details.penalty],
    ['Тех. штраф', -details.technical],
  ]

  if (ciEnabled) lines.splice(2, 0, ['Компенсация Ci', details.ci])
  return (
    <Popover.Portal>
      <Popover.Positioner
        side="left"
        sideOffset={8}
        collisionPadding={8}
        className="z-20"
      >
        <Popover.Popup className="score-details">
          <Popover.Title className="mb-2 font-semibold break-words">
            {player.name}
          </Popover.Title>
          <dl>
            {lines.map(([label, amount]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd
                  className={
                    amount > 0
                      ? 'text-green-300'
                      : amount < 0
                        ? 'text-red-300'
                        : 'text-muted-foreground'
                  }
                >
                  {signedFormat.format(amount)}
                </dd>
              </div>
            ))}
            <div className="border-border mt-2 border-t pt-2 font-semibold">
              <dt>Итого</dt>
              <dd>{pointsFormat.format(totalPoints)}</dd>
            </div>
          </dl>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}

type GameHeaderProps = {
  game: GameSummary
  canJudge: boolean
} & (
  | { variant: 'card'; onDeleted: () => void }
  | { variant: 'protocol'; event?: Competition }
)

export function GameHeader(props: GameHeaderProps) {
  const { game, canJudge } = props
  const { id, number, outcome, round, table } = game
  const title = 'Игра ' + number
  const Heading = props.variant === 'protocol' ? 'h1' : 'div'
  const NumberLabel = props.variant === 'protocol' ? 'div' : 'h2'
  return (
    <header className="game-card-header" data-outcome={outcome || undefined}>
      {props.variant === 'protocol' && props.event && (
        <a className="game-event-link" href={eventLink(props.event) + '/games'}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{props.event.name}</span>
        </a>
      )}
      <Heading className="game-winner">
        {outcome ? outcomeLabels[outcome] : 'В процессе'}
      </Heading>
      <div className="game-card-meta">
        <NumberLabel className="game-card-number">
          {props.variant === 'protocol' ? (
            title
          ) : (
            <a
              className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              href={!outcome && canJudge ? judgePath(id) : '/games/' + id}
            >
              {title}
            </a>
          )}
          {!!round && (
            <span>
              Тур {round} · Стол {table}
            </span>
          )}
          {game.excluded && <span>Вне зачёта</span>}
        </NumberLabel>
        {canJudge && (
          <a className="game-judge-link" href={judgePath(id)}>
            <NotebookPen aria-hidden="true" size={16} />
            Судить
          </a>
        )}
        {props.variant === 'card' && canJudge && !outcome && !round && (
          <DeleteGameButton
            id={id}
            number={number}
            onDeleted={props.onDeleted}
          />
        )}
      </div>
      {props.variant === 'protocol' && game.archived && (
        <div className="game-archive">
          {[game.eventName, game.clubName, 'В архиве']
            .filter(Boolean)
            .join(' · ')}
        </div>
      )}
    </header>
  )
}

export function GamePreview({
  players,
  ciEnabled,
}: {
  players: PlayerResult[]
  ciEnabled: boolean
}) {
  const { data } = useDirectory()
  const rated = players.some((player) => player.elo)
  if (players.length === 0) {
    return <p className="text-muted-foreground text-sm">Игроки не указаны.</p>
  }

  return (
    <Popover.Root<PlayerResult>>
      {({ payload }) => (
        <>
          <table
            className="game-results w-full text-left text-sm"
            aria-label="Результаты игроков"
          >
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th scope="col" className="result-number">
                  №
                </th>
                <th scope="col">Игрок</th>
                <th scope="col" className="result-role text-center">
                  Роль
                </th>
                <th scope="col" className="result-points text-right">
                  Баллы
                </th>
                {rated && (
                  <th className="result-elo text-right" scope="col">
                    Δ Elo
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {players.map((player) => {
                const profile = player.playerId
                  ? data?.players.find((p) => p.id === player.playerId)
                  : undefined
                const alias = player.playerId ? profile?.alias : player.alias
                const points = pointsFormat.format(player.totalPoints)
                return (
                  <tr key={player.place} className="border-border border-t">
                    <td className="text-muted-foreground text-xs">
                      {player.place}
                    </td>
                    <th
                      scope="row"
                      className="player-strip pr-1 font-medium break-all"
                      data-background={profile?.appearance.background}
                    >
                      {alias ? (
                        <a
                          className="player-compact hover:underline"
                          href={'/players/' + alias}
                          title={'@' + alias}
                        >
                          {profile && <PlayerAvatar player={profile} />}
                          <span>
                            <span data-nick={profile?.appearance.nicknameColor}>
                              {player.name}
                            </span>
                            {players.some(
                              (p) =>
                                p.place !== player.place &&
                                p.name === player.name,
                            ) && ' @' + alias}
                          </span>
                        </a>
                      ) : (
                        player.name
                      )}
                    </th>
                    <td className="text-center">
                      {!isCivilian(player.role) && (
                        <RoleIcon role={player.role} />
                      )}
                    </td>
                    <td
                      className={
                        player.totalPoints < 0
                          ? 'text-right font-semibold text-red-300'
                          : 'text-right font-semibold'
                      }
                    >
                      {player.details ? (
                        <Popover.Trigger
                          payload={player}
                          openOnHover
                          delay={140}
                          aria-label={
                            'Баллы игрока ' +
                            player.name +
                            ', ' +
                            points +
                            '. Подробнее'
                          }
                          className="game-points"
                        >
                          {points}
                        </Popover.Trigger>
                      ) : (
                        points
                      )}
                    </td>
                    {rated && (
                      <td className="text-right font-semibold">
                        {player.elo ? (
                          <span
                            className="elo-line"
                            data-sign={Math.sign(player.elo.delta)}
                          >
                            {signedFormat.format(player.elo.delta)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {payload && <ScoreDetails player={payload} ciEnabled={ciEnabled} />}
        </>
      )}
    </Popover.Root>
  )
}

export function HomePage() {
  const { data, isError } = useDirectory()
  return (
    <div className="app-shell home-page">
      <AppNav />
      {data ? (
        <Dashboard d={data} />
      ) : (
        <p className="dir-empty">
          {isError ? 'Не удалось загрузить данные' : 'Загрузка…'}
        </p>
      )}
    </div>
  )
}
export function EventGames({
  games,
  closed = false,
}: {
  games: GameSummary[]
  closed?: boolean
}) {
  const user = useManagement()
  const cache = useQueryClient()
  const [query, setQuery] = useState('')
  function removeFromList() {
    void cache.invalidateQueries({ queryKey: ['games'] })
    void cache.invalidateQueries({ queryKey: ['directory'] })
  }
  const visible = games.filter((game) =>
    matchesSearch(
      query,
      'Игра ' + game.number,
      ...game.players.map((p) => p.name + ' @' + p.alias),
    ),
  )
  return (
    <section aria-label="Игры">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <label className="games-search">
          <Search size={16} />
          <input
            aria-label="Поиск по играм"
            type="search"
            placeholder={searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      {games.length === 0 ? (
        <p className="text-muted-foreground text-sm">Пока нет игр.</p>
      ) : (
        <ul className="games-list">
          {visible?.length === 0 && (
            <li className="text-muted-foreground text-sm">
              Ничего не найдено.
            </li>
          )}
          {visible.map((game) => (
            <li key={game.id}>
              <article className="app-panel game-card overflow-hidden">
                <GameHeader
                  variant="card"
                  game={game}
                  canJudge={
                    !closed &&
                    gameControl(user, game.eventId, game.canEdit, game.table)
                  }
                  onDeleted={removeFromList}
                />
                {game.outcome && (
                  <div className="game-scoreboard px-4 pb-2">
                    <GamePreview
                      players={game.players}
                      ciEnabled={game.ciEnabled}
                    />
                  </div>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
