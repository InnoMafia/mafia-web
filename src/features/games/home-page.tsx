import clubLogo from '@/assets/innopolis-mafia-club.png'
import { useCallback, useEffect, useRef, useState } from 'react'
import { outcomeLabels, roleLabels } from '../judge/game-state'
import { CreateGameButton } from './create-game-button'
import { DeleteGameButton } from './delete-game-button'
import { judgePath, listSavedGames, type GameSummary } from './game-api'
import './home-page.css'

const pointsFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
})

function GamePreview({ players }: { players: GameSummary['players'] }) {
  if (players.length === 0) {
    return <p className="text-muted-foreground text-sm">Игроки не указаны.</p>
  }

  return (
    <table className="w-full text-left text-sm" aria-label="Результаты игроков">
      <thead className="text-muted-foreground text-xs">
        <tr>
          <th scope="col" className="pb-2 pr-2 font-medium">
            №
          </th>
          <th scope="col" className="pb-2 pr-2 font-medium">
            Игрок
          </th>
          <th scope="col" className="pb-2 pr-2 font-medium">
            Роль
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Баллы
          </th>
        </tr>
      </thead>
      <tbody>
        {players.map((player) => (
          <tr
            key={player.place}
            className="game-result-row border-border border-t"
            data-role={player.role}
          >
            <td className="text-muted-foreground py-1.5 pr-2 tabular-nums">
              <span className="game-result-seat">{player.place}</span>
            </td>
            <th scope="row" className="py-1.5 pr-2 font-medium break-all">
              {player.name}
            </th>
            <td className="text-muted-foreground py-1.5 pr-2">
              {player.role !== 'unassigned' && player.role !== 'civilian' && (
                <span className="game-result-role font-semibold">
                  {roleLabels[player.role]}
                </span>
              )}
            </td>
            <td className="py-1.5 text-right font-semibold tabular-nums">
              <span
                className={player.totalPoints < 0 ? 'text-red-300' : undefined}
              >
                {pointsFormat.format(player.totalPoints)}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function HomePage() {
  const [games, setGames] = useState<GameSummary[] | null>(null)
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

  return (
    <main className="mx-auto min-h-dvh w-full max-w-6xl px-4 py-8 sm:px-7">
      <header className="mb-10 flex justify-center">
        <img
          className="h-auto w-48 max-w-full"
          src={clubLogo}
          alt="Innopolis mafia club"
          width={556}
          height={216}
        />
      </header>
      <section aria-labelledby="games-title">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1
            id="games-title"
            className="text-2xl font-semibold tracking-tight"
          >
            Игры
          </h1>
          <CreateGameButton label="Создать игру" className="gap-2" />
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
          <ul className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {games.map(({ id, outcome, players, number }) => (
              <li key={id}>
                <article className="border-border bg-card overflow-hidden rounded-xl border">
                  <header
                    className="game-card-header flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3"
                    data-outcome={outcome}
                  >
                    <h2 className="font-semibold">
                      <a
                        className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                        href={judgePath(id)}
                      >
                        Игра {number}
                      </a>
                    </h2>
                    <div className="flex items-center gap-2">
                      <span
                        className={outcome ? 'text-xs' : 'text-primary text-xs'}
                      >
                        {outcome ? outcomeLabels[outcome] : 'В процессе'}
                      </span>
                      <DeleteGameButton
                        id={id}
                        number={number}
                        onDeleted={removeFromList}
                      />
                    </div>
                  </header>
                  {outcome && (
                    <div className="px-4 pt-3 pb-2">
                      <GamePreview players={players} />
                    </div>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
