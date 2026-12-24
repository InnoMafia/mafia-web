import { AuthPage, useAccount } from './features/access/account'
import { Obs } from './features/access/studio'
import { lazy, StrictMode, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  GameApiError,
  judgePath,
  listSavedGames,
  readSavedGame,
  type SavedGame,
} from './features/games/game-api'
import { HomePage } from './features/games/home-page'
import './theme.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './features/directory/directory.css'
const DirectoryPage = lazy(() => import('./features/directory/directory-page'))
const queries = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000 } },
})

const JudgePage = lazy(() => import('./features/judge/judge-page'))
const judgeRoute = /^\/judge(?:\/([a-z0-9-]+))?\/?$/.exec(
  window.location.pathname,
)

function JudgeRoute({ id }: { id?: string }) {
  const { judge, admin, referee } = useAccount()
  const [saved, setSaved] = useState<SavedGame | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    const request = new AbortController()

    async function open() {
      try {
        let selected = id
        if (!selected) {
          const records = (await listSavedGames(request.signal)).filter(
            (g) => judge[g.eventId] || referee[g.eventId] === g.table,
          )
          selected = (records.find((game) => !game.outcome) ?? records[0])?.id
          if (!selected) {
            setSaved(null)
            return
          }
          window.history.replaceState(null, '', judgePath(selected))
        }
        const game = await readSavedGame(selected, request.signal)
        if (!request.signal.aborted) setSaved(game)
      } catch (error) {
        if (request.signal.aborted) return
        setError(
          error instanceof GameApiError && error.status === 403
            ? 'Для этой игры нужен доступ судьи.'
            : error instanceof GameApiError && error.status === 404
              ? 'Игра не найдена.'
              : 'Не удалось открыть игру на сервере.',
        )
      }
    }

    void open()
    return () => request.abort()
  }, [id, judge, referee])

  if (
    !admin &&
    saved?.game.eventId &&
    !judge[saved.game.eventId] &&
    referee[saved.game.eventId] !== saved.game.table
  )
    return <HomePage />
  if (saved === null) return <HomePage />
  if (error)
    return (
      <main className="mx-auto max-w-xl p-6">
        <p className="mb-3 text-red-300" role="alert">
          {error}
        </p>
        <a href="/" className="text-primary underline">
          На главную
        </a>
      </main>
    )
  if (!saved)
    return (
      <p className="text-muted-foreground p-6" role="status">
        Загрузка игры…
      </p>
    )
  return (
    <Suspense fallback={null}>
      <JudgePage saved={saved} />
    </Suspense>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Root element is missing')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      {window.location.pathname === '/obs' ? (
        <Obs />
      ) : ['/login', '/register'].includes(window.location.pathname) ? (
        <AuthPage />
      ) : judgeRoute ? (
        <JudgeRoute id={judgeRoute[1]} />
      ) : window.location.pathname === '/' ? (
        <HomePage />
      ) : (
        <Suspense fallback={<p role="status">Загрузка…</p>}>
          <DirectoryPage />
        </Suspense>
      )}
    </QueryClientProvider>
  </StrictMode>,
)
