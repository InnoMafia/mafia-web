import { Check, Plus, Search, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { matchPlayer, type Directory, type Profile } from '../directory/api'
import { useManagement, useAccessChange } from './account'
import './team.css'

type Scope = 'club' | 'rating' | 'tournament'
type Props = { scope: Scope; target: string; d: Directory }
const titles = {
  judge: 'Админ',
  organizer: 'Организатор',
  operator: 'Оператор',
}
type Role = keyof typeof titles
const addLabels = {
  judge: 'Добавить админа',
  organizer: 'Добавить организатора',
  operator: 'Добавить оператора',
}

function Person({ player }: { player: Profile }) {
  return (
    <a className="staff-person" href={'/players/' + player.alias}>
      {player.name}
      <small>@{player.alias}</small>
    </a>
  )
}

export function Team({ scope, target, d }: Props) {
  const user = useManagement()
  const { busy, change, error } = useAccessChange(scope, target)
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<Role>('judge')
  const club = scope === 'club'
  const owner = club ? user.clubs[target] : user.manage[target]
  const manager = owner || (scope === 'tournament' && user.organizer[target])
  const parent = club ? target : d.events.find((e) => e.id === target)?.clubId
  const ownerId = d.clubs.find((c) => c.id === parent)?.ownerId
  const staff = user.entries.filter(
    (e) => e.scope === scope && e.target === target && e.status === 'assigned',
  )
  const inherited = new Set(
    user.entries
      .filter(
        (e) =>
          scope === 'rating' &&
          e.scope === 'club' &&
          e.target === parent &&
          e.role === 'judge',
      )
      .map((e) => e.playerId),
  )
  const registered = new Set(user.registered)
  const roles: Role[] =
    scope === 'tournament' ? ['judge', 'organizer', 'operator'] : ['judge']
  const candidates = d.players.filter(
    (p) =>
      registered.has(p.id) &&
      (role !== 'judge' || (p.id !== ownerId && p.id !== user.id)) &&
      (!club || p.clubId === target) &&
      !staff.some((e) => e.playerId === p.id && e.role === role) &&
      !(role === 'judge' && inherited.has(p.id)) &&
      matchPlayer(p, query),
  )
  function open(next: Role) {
    setRole(next)
    setQuery('')
    dialog.current?.showModal()
  }
  return (
    <div className="staff">
      {roles.map((kind) => {
        const editable = manager && (kind !== 'organizer' || owner)
        const assigned = new Set(
          staff.filter((e) => e.role === kind).map((e) => e.playerId),
        )
        const members = d.players.filter(
          (p) =>
            assigned.has(p.id) || (kind === 'judge' && inherited.has(p.id)),
        )
        if (!editable && !members.length && kind !== 'judge') return null
        return (
          <table key={kind} aria-label={titles[kind]}>
            <thead>
              <tr>
                <th>#</th>
                <th>{titles[kind]}</th>
                <th>
                  {editable && (
                    <button
                      className="staff-positive"
                      title={addLabels[kind]}
                      aria-label={addLabels[kind]}
                      onClick={() => open(kind)}
                    >
                      <Plus />
                    </button>
                  )}
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((p, i) => (
                <tr key={p.id}>
                  <td>{i + 1}</td>
                  <td>
                    <Person player={p} />
                    {kind === 'judge' && inherited.has(p.id) && (
                      <small>Админ клуба</small>
                    )}
                  </td>
                  <td>
                    {editable && assigned.has(p.id) && (
                      <button
                        className="staff-negative"
                        disabled={busy}
                        title="Снять роль"
                        aria-label={'Снять роль · ' + p.alias}
                        onClick={() => {
                          if (
                            window.confirm(
                              'Снять роль «' +
                                titles[kind] +
                                '» у @' +
                                p.alias +
                                '?',
                            )
                          )
                            void change('revoke', p.id, kind)
                        }}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!members.length && (
                <tr>
                  <td colSpan={3}>Пока нет назначений</td>
                </tr>
              )}
            </tbody>
          </table>
        )
      })}
      {error && <p role="alert">{error}</p>}
      <dialog className="dir-dialog" ref={dialog} aria-label={addLabels[role]}>
        <div className="dir-form">
          <div className="dir-line">
            <h2>{addLabels[role]}</h2>
            <button
              aria-label="Закрыть"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <label className="staff-search">
            <Search size={17} />
            <input
              autoFocus
              type="search"
              aria-label="Поиск игрока"
              placeholder="Ник или @alias"
              value={query}
              onChange={(ev) => setQuery(ev.target.value)}
            />
          </label>
          {role === 'judge' && (
            <small>
              {scope === 'rating'
                ? 'Админ может проводить игры рейтинга.'
                : scope === 'tournament'
                  ? 'Админ управляет участниками, стадиями, судьями и рассадкой, проводит игры и подводит итоги.'
                  : 'Админ может проводить игры и рассматривать заявки.'}
            </small>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="staff-options">
            {!candidates.length && (
              <p>
                {query
                  ? 'Никого не найдено'
                  : club
                    ? 'Нет доступных участников клуба с аккаунтом'
                    : 'Нет доступных игроков с аккаунтом'}
              </p>
            )}
            {candidates.map((p) => (
              <button
                key={p.id}
                disabled={busy}
                onClick={async () => {
                  if (await change('grant', p.id, role)) dialog.current?.close()
                }}
              >
                <span>
                  {p.name} <small>@{p.alias}</small>
                </span>
                <Plus size={18} />
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  )
}

export function Applications({ target, d }: Omit<Props, 'scope'>) {
  const scope = 'club'
  const u = useManagement()
  const { busy, change, error } = useAccessChange(scope, target)
  const entries = u.entries.filter(
    (e) => e.scope === scope && e.target === target && !e.role,
  )
  const pending = entries.filter((e) => e.status === 'pending')
  const players = new Map(d.players.map((p) => [p.id, p]))
  return (
    <div className="staff">
      {error && <p role="alert">{error}</p>}
      <table aria-label="Заявки на вступление">
        <thead>
          <tr>
            <th>#</th>
            <th>Игрок</th>
            <th>Решение</th>
          </tr>
        </thead>
        <tbody>
          {pending.map((entry, i) => {
            const p = players.get(entry.playerId)
            if (!p) return null
            return (
              <tr key={p.id}>
                <td>{i + 1}</td>
                <td>
                  <Person player={p} />
                </td>
                <td>
                  <div className="staff-decision">
                    <button
                      className="staff-positive"
                      disabled={busy}
                      aria-label={'Принять · ' + p.alias}
                      title="Принять"
                      onClick={() => change('accept', p.id)}
                    >
                      <Check />
                    </button>
                    <button
                      className="staff-negative"
                      disabled={busy}
                      aria-label={'Отклонить · ' + p.alias}
                      title="Отклонить"
                      onClick={() => change('reject', p.id)}
                    >
                      <X />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
          {!pending.length && (
            <tr>
              <td colSpan={3}>Новых заявок нет</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
