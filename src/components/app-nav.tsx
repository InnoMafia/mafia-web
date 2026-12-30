import { AccountNav, useAccount } from '@/features/access/account'
import { Users, Building2, Trophy, ChartColumn } from '@/components/icons'
import { Brand } from './brand'
import type { MouseEventHandler } from 'react'

const links = [
  ['/players', 'Игроки', Users],
  ['/clubs', 'Клубы', Building2],
  ['/ratings', 'Рейтинги', ChartColumn],
  ['/tournaments', 'Турниры', Trophy],
] as const

export function AppNav({
  onNavigate,
}: {
  onNavigate?: MouseEventHandler<HTMLAnchorElement>
}) {
  const account = useAccount()
  const section = '/' + location.pathname.split('/')[1]
  return (
    <header className="app-nav">
      <Brand onClick={onNavigate} />
      <nav aria-label="Навигация">
        {links.map(([href, label, Icon]) => (
          <a
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={section === href ? 'page' : undefined}
          >
            <Icon />
            {label}
          </a>
        ))}
      </nav>
      <div className="nav-account">
        {!account.id && (
          <a className="app-primary" href="/register" onClick={onNavigate}>
            Регистрация
          </a>
        )}
        <AccountNav onNavigate={onNavigate} />
      </div>
    </header>
  )
}
