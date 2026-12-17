import { Crosshair, Gamepad2, ListOrdered } from 'lucide-react'
import type { MouseEventHandler } from 'react'

type NavProps =
  | { page: 'games'; hasGames: boolean }
  | { page: 'judge'; onHome: MouseEventHandler<HTMLAnchorElement> }

export function AppNav(props: NavProps) {
  const judging = props.page === 'judge'
  const home = judging ? props.onHome : undefined
  return (
    <header className="app-nav">
      <a
        className="app-brand"
        href="/"
        aria-label="Innopolis mafia club — на главную"
        onClick={home}
      >
        <span>
          <Crosshair size={19} />
        </span>{' '}
        MAFIA <small>Пульт ведущего</small>
      </a>
      <nav aria-label="Навигация">
        {judging || props.hasGames ? (
          <a
            href={judging ? '#console' : '/judge'}
            aria-current={judging ? 'page' : undefined}
          >
            <Gamepad2 /> Пульт
          </a>
        ) : (
          <span aria-disabled="true" title="Сначала создайте игру">
            <Gamepad2 /> Пульт
          </span>
        )}
        <a href="/" onClick={home} aria-current={judging ? undefined : 'page'}>
          <ListOrdered /> Игры
        </a>
      </nav>
    </header>
  )
}
