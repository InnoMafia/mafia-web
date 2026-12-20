import { AccountNav, useAccount } from '@/features/access/account'
import {
  Gamepad2,
  House,
  Users,
  Building2,
  Trophy,
  ChartColumn,
} from 'lucide-react'
import { Brand } from './brand'
import type { MouseEventHandler } from 'react'

type NavProps =
  | { page: 'home' }
  | { page: 'directory'; hasGames: boolean }
  | { page: 'judge'; onHome: MouseEventHandler<HTMLAnchorElement> }

export function AppNav(props: NavProps) {
  const account = useAccount()
  const judging = props.page === 'judge'
  const home = judging ? props.onHome : undefined
  return (
    <header className="app-nav">
      <Brand onClick={home} />
      <nav aria-label="Навигация">
        {props.page !== 'home' && (
          <>
            <a href="/" onClick={home}>
              <House /> Главная
            </a>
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
            {judging ||
            (props.hasGames && Object.keys(account.judge).length > 0) ? (
              <a
                href={judging ? '#console' : '/judge'}
                aria-current={judging ? 'page' : undefined}
              >
                <Gamepad2 /> Пульт
              </a>
            ) : null}
          </>
        )}
        {props.page === 'home' && !account.id && (
          <a className="app-primary" href="/register">
            Регистрация
          </a>
        )}
        <AccountNav />
      </nav>
    </header>
  )
}
