import type { ReactNode } from 'react'
import {
  Vault,
  Building2,
  Users,
  Trophy,
  ChartColumn,
  Gamepad2,
  ListOrdered,
  Inbox,
  UserRoundCog,
  History,
  SlidersHorizontal,
  Radio,
  CalendarRange,
  ArrowLeft,
  Check,
} from '@/components/icons'
import { adminPrefix } from '../access/management'

const links = {
  applications: [Inbox, 'Заявки'],
  team: [UserRoundCog, 'Администраторы'],
  manage: [CalendarRange, 'Проведение'],
  operator: [Radio, 'Трансляции'],
  log: [History, 'Журнал'],
  settings: [SlidersHorizontal, 'Настройки'],
} as const
const sections = {
  clubs: [
    ['', Building2, 'Обзор'],
    ['players', Users, 'Игроки'],
    ['tournaments', Trophy, 'Турниры'],
    ['ratings', ChartColumn, 'Рейтинги'],
  ],
  ratings: [
    ['', ListOrdered, 'Итоговая таблица'],
    ['games', Gamepad2, 'Игры'],
  ],
  tournaments: [
    ['', Trophy, 'Обзор'],
    ['players', Users, 'Участники'],
    ['games', Gamepad2, 'Игры'],
    ['results', ListOrdered, 'Таблица'],
  ],
} as const
type Kind = keyof typeof sections
type Link = keyof typeof links
type Actions = Partial<Record<Link | 'treasury', boolean>>
export function hasSection(
  kind: Kind,
  tab: string | undefined,
  actions: Actions,
) {
  return (
    sections[kind].some(([key]) => key === (tab ?? '')) ||
    Object.entries(actions).some(([key, allowed]) => allowed && key === tab)
  )
}
export function Controls({
  kind,
  base,
  active = '',
  actions,
  count = 0,
  children,
}: {
  kind: Kind
  base: string
  active?: string
  actions: Actions
  count?: number
  children?: ReactNode
}) {
  const visible = (Object.keys(links) as Link[]).filter((k) => actions[k])
  const path = adminPrefix + base
  return (
    <nav
      className="entity-controls app-panel"
      aria-label="Разделы страницы"
      data-kind={kind}
    >
      <div className="entity-links">
        {sections[kind].map(([key, Icon, label]) => (
          <a
            key={key}
            href={path + (key ? '/' + key : '')}
            aria-current={active === key ? 'page' : undefined}
          >
            <Icon size={18} />
            {label}
          </a>
        ))}
        {actions.treasury && (
          <a
            href={path + '/treasury'}
            aria-current={active === 'treasury' ? 'page' : undefined}
          >
            <Vault size={18} />
            Казна
          </a>
        )}
      </div>
      {visible.length > 0 && (
        <div
          className="entity-links staff-links"
          role="group"
          aria-label="Управление"
        >
          {visible.map((k) => {
            const [Icon, label] = links[k]
            return (
              <a
                key={k}
                href={path + '/' + k}
                aria-current={active === k ? 'page' : undefined}
              >
                <Icon size={18} />
                {label}
                {k === 'applications' && count > 0 && (
                  <span className="request-total">{count}</span>
                )}
              </a>
            )
          })}
        </div>
      )}
      {children}
    </nav>
  )
}
export function SettingsPage({
  title,
  back,
  to,
  sections,
  current,
  select,
  children,
}: {
  title: string
  back: string
  to: string
  sections: Record<string, string>
  current: string
  select: (key: string) => void
  children: ReactNode
}) {
  return (
    <section className="entity-settings">
      <a href={adminPrefix + to} className="settings-back">
        <ArrowLeft size={17} />
        {back}
      </a>
      <h1>{title}</h1>
      <div className="settings-layout">
        <nav className="app-panel" aria-label={title}>
          {Object.entries(sections).map(([k, label]) => (
            <button
              type="button"
              className={k === 'delete' ? 'danger' : ''}
              key={k}
              aria-pressed={current === k}
              onClick={() => select(k)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="app-panel settings-body">
          <h2>{sections[current]}</h2>
          {children}
        </div>
      </div>
    </section>
  )
}
export function SaveBar({ to, busy }: { to: string; busy: boolean }) {
  return (
    <div className="settings-save">
      <a className="dir-edit" href={adminPrefix + to}>
        Отмена
      </a>
      <button type="submit" className="app-primary" disabled={busy}>
        <Check size={17} />
        Сохранить
      </button>
    </div>
  )
}
