import {
  Crosshair,
  Gamepad2,
  ListOrdered,
  Users,
  Building2,
  Trophy,
  ChartColumn,
} from 'lucide-react'
import type { MouseEventHandler } from 'react'

type NavProps =
  | { page: 'games' | 'directory'; hasGames: boolean }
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
        INNOMAFIA
      </a>
      <nav aria-label="Навигация">
        {(
          [
            ['players', 'Игроки', Users],
            ['clubs', 'Клубы', Building2],
            ['ratings', 'Рейтинги', ChartColumn],
            ['tournaments', 'Турниры', Trophy],
          ] as const
        ).map(([path, label, Icon]) => (
          <a
            key={path}
            href={'/' + path}
            onClick={home}
            aria-current={
              window.location.pathname.split('/')[1] === path
                ? 'page'
                : undefined
            }
          >
            <Icon />
            {label}
          </a>
        ))}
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
        <a
          href="/"
          onClick={home}
          aria-current={props.page === 'games' ? 'page' : undefined}
        >
          <ListOrdered /> Игры
        </a>
      </nav>
    </header>
  )
}
