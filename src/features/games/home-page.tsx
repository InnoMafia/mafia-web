import { matchesSearch, searchPlaceholder } from '@/lib/search'
import { gameControl } from '../access/management'
import { useManagement } from '../access/account'
import { useDirectory } from '../directory/api'
import { Dashboard } from './dashboard'
import { useQueryClient } from '@tanstack/react-query'
import { AppNav } from '@/components/app-nav'
import { Popover } from '@base-ui/react/popover'
import { Search, Trophy } from 'lucide-react'
import { useState } from 'react'
import { RoleIcon } from '../judge/role-icon'
import { outcomeLabels } from '../judge/game-state'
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

export function GamePreview({
  players,
  ciEnabled,
}: {
  players: PlayerResult[]
  ciEnabled: boolean
}) {
  const { data } = useDirectory()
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
                <th scope="col" className="w-8">
                  №
                </th>
                <th scope="col">Игрок</th>
                <th scope="col" className="w-14 text-center">
                  Роль
                </th>
                {ciEnabled && (
                  <th
                    scope="col"
                    title="Компенсация за первую ночь"
                    className="w-14 text-right"
                  >
                    Ci
                  </th>
                )}
                <th scope="col" className="w-16 text-right">
                  Баллы
                </th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => {
                const alias = player.playerId
                  ? data?.players.find((p) => p.id === player.playerId)?.alias
                  : player.alias
                const points = pointsFormat.format(player.totalPoints)
                return (
                  <tr key={player.place} className="border-border border-t">
                    <td className="text-muted-foreground text-xs">
                      {player.place}
                    </td>
                    <th scope="row" className="pr-1 font-medium break-all">
                      {alias ? (
                        <a
                          className="hover:underline"
                          href={'/players/' + alias}
                          title={'@' + alias}
                        >
                          {player.name}
                          {players.some(
                            (p) =>
                              p.place !== player.place &&
                              p.name === player.name,
                          ) && ' @' + alias}
                        </a>
                      ) : (
                        player.name
                      )}
                    </th>
                    <td className="text-center">
                      <RoleIcon role={player.role} />
                    </td>
                    {ciEnabled && (
                      <td className="text-right text-muted-foreground">
                        {player.details?.ci ? (
                          <span className="text-primary">
                            {signedFormat.format(player.details.ci)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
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
          {visible.map(
            ({
              id,
              outcome,
              players,
              number,
              eventId,
              round,
              table,
              excluded,
              canEdit,
              ciEnabled,
            }) => {
              return (
                <li key={id}>
                  <article className="app-panel game-card overflow-hidden">
                    <header
                      className="game-card-header flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3"
                      data-outcome={outcome}
                    >
                      <h2 className="font-semibold">
                        <a
                          className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                          href={
                            closed ||
                            outcome ||
                            !gameControl(user, eventId, canEdit, table)
                              ? '/games/' + id
                              : judgePath(id)
                          }
                        >
                          Игра {number}
                        </a>
                        {!!round && (
                          <span className="block text-xs font-normal">
                            Тур {round} · Стол {table}
                          </span>
                        )}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={
                            outcome ? 'game-winner' : 'text-primary text-xs'
                          }
                        >
                          {outcome && outcome !== 'draw' && (
                            <Trophy aria-hidden="true" size={16} />
                          )}
                          {excluded && 'Вне зачёта · '}
                          {outcome ? outcomeLabels[outcome] : 'В процессе'}
                        </span>
                        {!closed &&
                          gameControl(user, eventId, canEdit, table) && (
                            <a
                              className="text-xs hover:underline"
                              href={judgePath(id)}
                            >
                              Судить
                            </a>
                          )}
                        {!closed &&
                          !outcome &&
                          !round &&
                          gameControl(user, eventId, canEdit, table) && (
                            <DeleteGameButton
                              id={id}
                              number={number}
                              onDeleted={removeFromList}
                            />
                          )}
                      </div>
                    </header>
                    {outcome && (
                      <div className="px-4 pb-2">
                        <GamePreview players={players} ciEnabled={ciEnabled} />
                      </div>
                    )}
                  </article>
                </li>
              )
            },
          )}
        </ul>
      )}
    </section>
  )
}
