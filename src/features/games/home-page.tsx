import clubLogo from '@/assets/innopolis-mafia-club.png'
import { useEffect, useState } from 'react'
import { outcomeLabels, roleLabels } from '../judge/game-state'
import { CreateGameButton } from './create-game-button'
import { judgePath, listSavedGames, type GameSummary } from './game-api'

const bonusFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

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
          <th
            scope="col"
            className="pb-2 text-right font-medium text-emerald-300"
          >
            Допы
          </th>
        </tr>
      </thead>
      <tbody>
        {players.map((player) => (
          <tr key={player.place} className="border-border border-t">
            <td className="text-muted-foreground py-1.5 pr-2 tabular-nums">
              {player.place}
            </td>
            <th scope="row" className="py-1.5 pr-2 font-medium break-all">
              {player.name}
            </th>
            <td className="text-muted-foreground py-1.5 pr-2">
              {player.role === 'unassigned' ? '—' : roleLabels[player.role]}
            </td>
            <td className="py-1.5 text-right tabular-nums">
              {player.bonus ? (
                <span className="text-emerald-300">
                  +{bonusFormat.format(player.bonus)}
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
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

  useEffect(() => {
    let request: AbortController | undefined
    const refresh = () => {
      request?.abort()
      const current = new AbortController()
      request = current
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
    }
    refresh()
    window.addEventListener('pageshow', refresh)
    return () => {
      window.removeEventListener('pageshow', refresh)
      request?.abort()
    }
  }, [])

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
                <article className="border-border bg-card rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h2 className="font-semibold">
                      <a
                        className="hover:text-primary focus-visible:outline-ring rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                        href={judgePath(id)}
                      >
                        Игра {number}
                      </a>
                    </h2>
                    <span
                      className={
                        outcome
                          ? 'text-muted-foreground text-xs'
                          : 'text-primary text-xs'
                      }
                    >
                      {outcome ? 'Завершена' : 'В процессе'}
                    </span>
                  </div>
                  {outcome && (
                    <>
                      <p className="text-primary my-3 text-sm">
                        {outcomeLabels[outcome]}
                      </p>
                      <GamePreview players={players} />
                    </>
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
