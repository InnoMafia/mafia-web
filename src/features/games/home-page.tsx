import { useDirectory, eventLink } from '../directory/api'
import { AppNav } from '@/components/app-nav'
import { Popover } from '@base-ui/react/popover'
import { Search, Trophy } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RoleIcon } from '../judge/role-icon'
import { outcomeLabels } from '../judge/game-state'
import { CreateGameButton } from './create-game-button'
import { DeleteGameButton } from './delete-game-button'
import { judgePath, listSavedGames, type GameSummary } from './game-api'
import './home-page.css'

const pointsFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
})

type PlayerResult = GameSummary['players'][number]
const signedFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})

function ScoreDetails({ player }: { player: PlayerResult }) {
  const { details, bonus, totalPoints } = player
  if (!details) return null
  const lines: [string, number][] = [
    ['Победа', details.victory],
    ['Лучший ход', details.bestMove],
    ['Доп. баллы', bonus],
    ['Минус судьи', -details.penalty],
    ['Тех. штраф', -details.technical],
  ]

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

export function GamePreview({ players }: { players: PlayerResult[] }) {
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
                <th scope="col" className="w-16 text-right">
                  Баллы
                </th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => {
                const points = pointsFormat.format(player.totalPoints)
                return (
                  <tr key={player.place} className="border-border border-t">
                    <td className="text-muted-foreground text-xs">
                      {player.place}
                    </td>
                    <th scope="row" className="pr-1 font-medium break-all">
                      {player.alias ? (
                        <a
                          className="hover:underline"
                          href={'/players/' + player.alias}
                          title={'@' + player.alias}
                        >
                          {player.name}
                          {players.some(
                            (p) =>
                              p.place !== player.place &&
                              p.name === player.name,
                          ) && ' @' + player.alias}
                        </a>
                      ) : (
                        player.name
                      )}
                    </th>
                    <td className="text-center">
                      <RoleIcon role={player.role} />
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
                  </tr>
                )
              })}
            </tbody>
          </table>
          {payload && <ScoreDetails player={payload} />}
        </>
      )}
    </Popover.Root>
  )
}

export function HomePage() {
  const directory = useDirectory()
  const [selected, setSelected] = useState('')
  const ratings =
    directory.data?.events.filter((e) => e.kind === 'ratings') ?? []
  const current = selected || ratings[0]?.id
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [query, setQuery] = useState('')
  const [failed, setFailed] = useState(false)
  const request = useRef<AbortController | null>(null)

  const refresh = useCallback(() => {
    request.current?.abort()
    const current = new AbortController()
    request.current = current
    void listSavedGames(current.signal).then(
      (games) => {
        if (current.signal.aborted) return
        setFailed(false)
        setGames(games)
      },
      () => {
        if (!current.signal.aborted) setFailed(true)
      },
    )
  }, [])

  useEffect(() => {
    refresh()
    window.addEventListener('pageshow', refresh)
    return () => {
      window.removeEventListener('pageshow', refresh)
      request.current?.abort()
    }
  }, [refresh])

  function removeFromList(id: string) {
    setGames((current) => current?.filter((game) => game.id !== id) ?? null)
    refresh()
  }

  const search = query.trim().toLowerCase()
  const visible = games?.filter(
    (game) =>
      ('игра ' + game.number).includes(search) ||
      game.players.some((player) => player.name.toLowerCase().includes(search)),
  )
  return (
    <main className="app-shell games-page">
      <AppNav page="games" hasGames={Boolean(games?.length)} />
      <section aria-labelledby="games-title">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 id="games-title" className="app-title mr-auto">
            Игры
          </h1>
          <label className="games-search">
            <Search size={16} />
            <input
              aria-label="Поиск по играм"
              type="search"
              placeholder="Номер игры или ник"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {current && (
            <>
              <select
                className="home-event"
                aria-label="Рейтинг для новой игры"
                value={current}
                onChange={(ev) => setSelected(ev.target.value)}
              >
                {ratings.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ·{' '}
                    {directory.data?.clubs.find((c) => c.id === e.clubId)?.name}
                  </option>
                ))}
              </select>
              <CreateGameButton
                eventId={current}
                label="Создать игру"
                className="app-primary gap-2"
              />
            </>
          )}
          {directory.isError && (
            <span role="alert">Не удалось загрузить рейтинги</span>
          )}
        </div>
        {failed ? (
          <p className="text-sm text-red-300" role="alert">
            Не удалось загрузить игры с сервера.
          </p>
        ) : games === null ? (
          <p className="text-muted-foreground text-sm" role="status">
            Загрузка игр…
          </p>
        ) : games.length === 0 ? (
          <p className="text-muted-foreground text-sm">Пока нет игр.</p>
        ) : (
          <ul className="games-list">
            {visible?.length === 0 && (
              <li className="text-muted-foreground text-sm">
                Ничего не найдено.
              </li>
            )}
            {visible?.map(
              ({ id, outcome, players, number, eventId, round, table }) => {
                const event = directory.data?.events.find(
                  (e) => e.id === eventId,
                )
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
                            href={outcome ? '/games/' + id : judgePath(id)}
                          >
                            Игра {number}
                          </a>
                          {event && (
                            <a
                              href={eventLink(event)}
                              className="block text-xs font-normal hover:underline"
                            >
                              {event.name}
                              {round
                                ? ' · Тур ' + round + ' · Стол ' + table
                                : ''}
                            </a>
                          )}
                        </h2>
                        <div className="flex items-center gap-2">
                          <span
                            className={
                              outcome ? 'game-winner' : 'text-primary text-xs'
                            }
                          >
                            {outcome && outcome !== 'draw' && (
                              <Trophy aria-hidden="true" size={16} />
                            )}
                            {outcome ? outcomeLabels[outcome] : 'В процессе'}
                          </span>
                          {outcome && (
                            <a
                              className="text-xs hover:underline"
                              href={judgePath(id)}
                            >
                              Пульт
                            </a>
                          )}
                          {!round && (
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
                          <GamePreview players={players} />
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
    </main>
  )
}
