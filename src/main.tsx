import { IconContext } from '@/components/icons'
import { ShopTheme } from './features/directory/shop-theme'
import { useAccount } from './features/access/account'
import {
  Component,
  lazy,
  StrictMode,
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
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
import './section-banner.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './features/directory/directory.css'
const AuthPage = lazy(async () => ({
  default: (await import('./features/access/auth-page')).AuthPage,
}))
const ShopPage = lazy(() => import('./features/directory/player-shop'))
const NewsPage = lazy(() => import('./features/news/news-page'))
const DirectoryPage = lazy(() => import('./features/directory/directory-page'))
const queries = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000 } },
})

const JudgePage = lazy(() => import('./features/judge/judge-page'))
const judgeRoute = /^\/judge(?:\/([a-z0-9-]+))?\/?$/.exec(
  window.location.pathname,
)

function JudgeRoute({ id }: { id?: string }) {
  const { judge, admin, referee, permissions } = useAccount()
  const [saved, setSaved] = useState<SavedGame | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    const request = new AbortController()

    async function open() {
      try {
        let selected = id
        if (!selected) {
          const records = (await listSavedGames(request.signal)).filter(
            (g) => g.canEdit,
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
  }, [id])

  if (
    !admin &&
    saved?.game.eventId &&
    !judge[saved.game.eventId] &&
    !permissions[saved.game.eventId]?.some((key) =>
      ['play', 'own', 'edit'].includes(key),
    ) &&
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
  return <JudgePage saved={saved} />
}

// A tab left open across a deployment may ask for a chunk from an older build.
// Wait for an explicit reload instead of interrupting the judge with a retry loop.
class PageBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="app-shell">
        <section className="dir-empty" role="alert">
          <p>Не удалось открыть страницу.</p>
          <button
            type="button"
            className="app-primary mt-4"
            onClick={() => location.reload()}
          >
            Обновить страницу
          </button>
        </section>
      </main>
    )
  }
}

const root = document.getElementById('root')
if (!root) throw new Error('Root element is missing')

createRoot(root).render(
  <StrictMode>
    <IconContext.Provider
      value={{ weight: 'fill', size: 24, 'aria-hidden': true }}
    >
      <QueryClientProvider client={queries}>
        <PageBoundary>
          <ShopTheme />
          <Suspense fallback={<p role="status">Загрузка…</p>}>
            {['/login', '/register'].includes(window.location.pathname) ? (
              <AuthPage />
            ) : judgeRoute ? (
              <JudgeRoute id={judgeRoute[1]} />
            ) : window.location.pathname === '/' ? (
              <HomePage />
            ) : /^\/news\/?$/.test(window.location.pathname) ? (
              <NewsPage />
            ) : /^\/shop\/?$/.test(window.location.pathname) ? (
              <ShopPage />
            ) : (
              <DirectoryPage />
            )}
          </Suspense>
        </PageBoundary>
      </QueryClientProvider>
    </IconContext.Provider>
  </StrictMode>,
)
