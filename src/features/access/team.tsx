import { useState } from 'react'
import { Check, Inbox, X } from '@/components/icons'
import { matchesSearch } from '@/lib/search'
import type { Directory } from '../directory/api'
import { SearchBox } from '../directory/catalog-filters'
import { Avatar, useManagement, useAccessChange } from './account'
import { RightsPanel } from './rights'
import './team.css'

export const Team = RightsPanel

export function Applications({ target, d }: { target: string; d: Directory }) {
  const u = useManagement()
  const { busy, change, error } = useAccessChange('club', target)
  const [query, setQuery] = useState('')
  const players = new Map(d.players.map((p) => [p.id, p]))
  const pending = u.entries
    .filter(
      (e) =>
        e.scope === 'club' &&
        e.target === target &&
        !e.role &&
        e.status === 'pending',
    )
    .map((e) => players.get(e.playerId))
    .filter((p) => p !== undefined)
  const visible = pending.filter((p) =>
    matchesSearch(query, p.name, '@' + p.alias),
  )
  return (
    <section
      className="app-panel applications"
      aria-label="Заявки на вступление"
    >
      <header>
        <h2 className="counted-heading">
          <span>Заявки на вступление</span>
          {pending.length > 0 && (
            <span className="heading-count">{pending.length}</span>
          )}
        </h2>
        {(pending.length >= 5 || query) && (
          <SearchBox
            value={query}
            onChange={setQuery}
            label="Поиск по заявкам"
          />
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {visible.length ? (
        <ul>
          {visible.map((p) => (
            <li
              key={p.id}
              className="player-strip"
              data-background={p.appearance.background}
            >
              <a href={'/players/' + p.alias}>
                <span
                  className="dir-icon"
                  data-frame={p.appearance.frame}
                  aria-hidden="true"
                >
                  <Avatar
                    scope="player"
                    id={p.id}
                    fallback={Array.from(p.name)[0]?.toUpperCase()}
                  />
                </span>
                <span>
                  <strong>
                    <span data-nick={p.appearance.nicknameColor}>{p.name}</span>
                  </strong>
                  <small>@{p.alias}</small>
                </span>
              </a>
              <div className="application-actions">
                <button
                  type="button"
                  className="app-primary"
                  disabled={busy}
                  aria-label={'Принять · ' + p.alias}
                  onClick={() => change('accept', p.id)}
                >
                  <Check />
                  Принять
                </button>
                <button
                  type="button"
                  className="application-decline"
                  disabled={busy}
                  aria-label={'Отклонить · ' + p.alias}
                  onClick={() => change('reject', p.id)}
                >
                  <X />
                  Отклонить
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="applications-empty" role="status">
          <Inbox />
          {pending.length ? 'По этому запросу заявок нет' : 'Новых заявок нет'}
        </div>
      )}
    </section>
  )
}
