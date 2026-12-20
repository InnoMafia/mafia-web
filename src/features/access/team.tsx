import { useEffect } from 'react'
import { UserPlus } from 'lucide-react'
import { useAccount, useAccessChange } from './account'
import type { Directory } from '../directory/api'

const roles = {
  judge: ['Судьи', 'Выбрать судью', 'Судья'],
  organizer: ['Организаторы', 'Выбрать организатора', 'Организатор'],
  operator: ['Операторы', 'Выбрать оператора', 'Оператор'],
} as const
const titles = {
  club: 'Судьи клуба',
  rating: 'Судьи рейтинга',
  tournament: 'Команда турнира',
}
type Role = keyof typeof roles
type Scope = keyof typeof titles

function revealTeam() {
  const panel = document.getElementById('team')
  if (panel instanceof HTMLDetailsElement) {
    panel.open = true
    panel.scrollIntoView({ block: 'nearest' })
    panel
      .querySelector<HTMLSelectElement>('select:not(:disabled)')
      ?.focus({ preventScroll: true })
  }
}

export function TeamLink({ tournament = false }: { tournament?: boolean }) {
  return (
    <a className="app-primary" href="#team" onClick={revealTeam}>
      <UserPlus size={16} />
      {tournament ? 'Команда турнира' : 'Назначить судью'}
    </a>
  )
}

export function Team({
  scope,
  target,
  d,
}: {
  scope: Scope
  target: string
  d: Directory
}) {
  const u = useAccount()
  const { busy, change, error } = useAccessChange(scope, target)
  const club = scope === 'club'
  const tournament = scope === 'tournament'
  const owner = club ? u.clubs[target] : u.manage[target]
  const staff = u.entries.filter(
    (e) => e.scope === scope && e.target === target && e.status === 'assigned',
  )
  const manager = owner || (tournament && u.organizer[target])
  useEffect(() => {
    if (!manager) return
    const show = () => {
      if (window.location.hash === '#team') revealTeam()
    }
    show()
    window.addEventListener('hashchange', show)
    return () => window.removeEventListener('hashchange', show)
  }, [manager])
  if (!manager) {
    if (window.location.hash === '#team') {
      return (
        <p className="membership" role="status">
          {u.id ? (
            'У аккаунта @' +
            u.alias +
            ' нет прав на назначение команды. Войдите под аккаунтом руководителя клуба или администратора.'
          ) : (
            <a className="join-link" href="/login">
              Войдите под аккаунтом руководителя клуба или администратора, чтобы
              назначить команду.
            </a>
          )}
        </p>
      )
    }
    if (scope === 'rating' && u.judge[target]) {
      return (
        <p className="membership">
          {staff.some((s) => s.playerId === u.id)
            ? 'Вы судья рейтинга'
            : 'Вы судья клуба'}
        </p>
      )
    }
    if (!tournament || !staff.length) return null
    return (
      <p className="membership">
        {staff.map((s) => roles[s.role as Role][2]).join(' · ')}
      </p>
    )
  }
  const parent =
    scope === 'rating'
      ? d.events.find((e) => e.id === target)?.clubId
      : undefined
  const inherited = parent
    ? u.entries.filter(
        (e) => e.scope === 'club' && e.target === parent && e.role === 'judge',
      )
    : []
  const registered = new Set(u.registered)
  const members = d.players
    .filter((p) => registered.has(p.id) && (!club || p.clubId === target))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  const label = (id: string) => {
    const player = d.players.find((p) => p.id === id)
    return player ? player.name + ' · @' + player.alias : 'Игрок'
  }
  const types: Role[] = tournament
    ? ['organizer', 'judge', 'operator']
    : ['judge']
  return (
    <section className="membership">
      <details id="team" className="app-panel">
        <summary>
          {titles[scope]} · {staff.length}
          {inherited.length > 0 && ' назначено напрямую'}
        </summary>
        <p>
          {club
            ? 'Судьи из числа участников клуба могут создавать рейтинги и вести игры во всех рейтингах клуба.'
            : tournament
              ? 'Организатор принимает заявки, публикует рассадку и назначает судей и операторов. Членство в клубе не требуется.'
              : 'Назначение действует только в этом рейтинге и сохраняется при выходе из клуба.'}
        </p>
        {inherited.length > 0 && (
          <p>
            Через клуб · {inherited.map((e) => label(e.playerId)).join(', ')}
          </p>
        )}
        {types.map((role) => {
          const list = staff.filter((e) => e.role === role)
          const options = members.filter(
            (p) => !list.some((e) => e.playerId === p.id),
          )
          const editable = owner || role !== 'organizer'
          return (
            <section key={role} aria-label={roles[role][0]}>
              {tournament && <h3>{roles[role][0]}</h3>}
              {editable && (
                <form
                  className="member-line"
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    const selected = String(
                      new FormData(ev.currentTarget).get('player'),
                    )
                    if (selected) void change('grant', selected, role)
                  }}
                >
                  <select
                    key={list.length}
                    name="player"
                    aria-label={roles[role][1]}
                    defaultValue=""
                    required
                    disabled={busy || !options.length}
                  >
                    <option value="">
                      {!options.length
                        ? 'Нет доступных аккаунтов'
                        : club
                          ? 'Выберите участника клуба'
                          : 'Выберите аккаунт'}
                    </option>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · @{p.alias}
                        {inherited.some((e) => e.playerId === p.id) &&
                          ' (судья клуба)'}
                      </option>
                    ))}
                  </select>
                  <button disabled={busy || !options.length}>Назначить</button>
                </form>
              )}
              {list.map((e) => (
                <div key={e.playerId} className="member-line">
                  <span>
                    {label(e.playerId)}
                    {e.playerId === u.id ? ' (вы)' : ''}
                  </span>
                  {editable && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          role !== 'operator' ||
                          window.confirm(
                            'Снять оператора? Эфир остановится, ссылку OBS потребуется заменить.',
                          )
                        )
                          void change('revoke', e.playerId, role)
                      }}
                    >
                      Снять
                    </button>
                  )}
                </div>
              ))}
            </section>
          )
        })}
        {error && <p role="alert">{error}</p>}
      </details>
    </section>
  )
}
