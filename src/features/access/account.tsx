import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { z } from 'zod'
import { LogOut, UserRound } from 'lucide-react'
import { Brand } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { client } from '../games/game-api'
import type { Directory } from '../directory/api'
import './account.css'

const flags = z.record(z.string(), z.boolean())
const accountSchema = z.object({
  id: z.string(),
  alias: z.string(),
  admin: z.boolean(),
  clubId: z.string(),
  clubs: flags,
  clubJudge: flags,
  organizer: flags,
  manage: flags,
  judge: flags,
  operator: flags,
  images: z.record(z.string(), z.string()),
  registered: z.array(z.string()),
  entries: z.array(
    z.object({
      scope: z.string(),
      target: z.string(),
      playerId: z.string(),
      status: z.string(),
      role: z.string(),
    }),
  ),
})
const empty = accountSchema.parse({
  id: '',
  alias: '',
  admin: false,
  clubId: '',
  clubs: {},
  clubJudge: {},
  organizer: {},
  manage: {},
  judge: {},
  operator: {},
  images: {},
  registered: [],
  entries: [],
})
export function useAccount(refresh = false) {
  return (
    useQuery({
      queryKey: ['account'],
      queryFn: async () => {
        const { data } = await client.GET('/api/v1/account')
        return accountSchema.parse(data?.data)
      },
      staleTime: 15000,
      refetchInterval: refresh ? 30000 : false,
    }).data ?? empty
  )
}
export function AccountNav() {
  const user = useAccount(true)
  const [failed, setFailed] = useState(false)
  if (!user.id)
    return (
      <a href="/login">
        <UserRound />
        Войти
      </a>
    )
  return (
    <>
      <a href={'/players/' + user.alias}>
        <UserRound />@{user.alias}
      </a>
      <button
        type="button"
        className="cursor-pointer"
        aria-label="Выйти"
        title="Выйти"
        onClick={async () => {
          try {
            const res = await client.POST('/api/v1/auth', {
              body: { action: 'logout' },
            })
            if (!res.response.ok) throw Error()
            window.location.assign('/')
          } catch {
            setFailed(true)
          }
        }}
      >
        <LogOut />
        {failed && 'Повторить'}
      </button>
    </>
  )
}

export function AuthPage() {
  const register = window.location.pathname === '/register'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <main className="auth-page">
      <section className="app-panel">
        <Brand />
        <h1>{register ? 'Регистрация' : 'Вход по почте'}</h1>
        <form
          className="dir-form"
          onSubmit={async (ev) => {
            ev.preventDefault()
            if (busy) return
            const f = new FormData(ev.currentTarget)
            const value = (k: string) => String(f.get(k) ?? '')
            setBusy(true)
            setError('')
            try {
              const result = await client.POST('/api/v1/auth', {
                body: {
                  action: register ? 'register' : 'login',
                  email: value('email'),
                  password: value('password'),
                  alias: value('alias'),
                  name: value('name'),
                  setup: value('setup'),
                },
              })
              if (!result.response.ok) {
                setError(result.error?.message ?? 'Проверьте данные')
                setBusy(false)
                return
              }
              window.location.assign(
                register ? '/players/' + value('alias').toLowerCase() : '/',
              )
            } catch {
              setBusy(false)
              setError('Не удалось связаться с сервером')
            }
          }}
        >
          <label>
            Электронная почта
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              maxLength={254}
              placeholder="name@example.com"
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              name="password"
              required
              minLength={10}
              maxLength={128}
              placeholder="Минимум 10 символов"
              autoComplete={register ? 'new-password' : 'current-password'}
            />
          </label>
          {register && (
            <>
              <label>
                Ник
                <input required name="name" maxLength={40} />
              </label>
              <label>
                Публичный alias
                <input
                  required
                  name="alias"
                  pattern="[a-zA-Z0-9_]{3,24}"
                  maxLength={24}
                  placeholder="impulse"
                />
                <small>3–24 символа, латиница, цифры и _</small>
              </label>
              <details>
                <summary>Настройка первого администратора</summary>
                <label>
                  Код установки
                  <input name="setup" type="password" autoComplete="off" />
                </label>
              </details>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" className="app-primary" disabled={busy}>
            {register ? 'Зарегистрироваться' : 'Войти'}
          </Button>
          <a href={register ? '/login' : '/register'}>
            {register ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт'}
          </a>
        </form>
      </section>
    </main>
  )
}

export function Avatar({
  scope,
  id,
  fallback,
}: {
  scope: string
  id: string
  fallback: ReactNode
}) {
  const version = useAccount().images[scope + ':' + id]
  return version ? (
    <img className="account-avatar" alt="" src={'/api/v1/images/' + version} />
  ) : (
    fallback
  )
}
export function useAccessChange(
  scope: 'club' | 'rating' | 'tournament',
  target: string,
) {
  const cache = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function change(action: string, playerId = '', role = '') {
    setBusy(true)
    setError('')
    try {
      const res = await client.POST('/api/v1/access', {
        body: { action, scope, target, playerId, role },
      })
      if (!res.response.ok)
        throw Error(res.error?.message ?? 'Не удалось сохранить')
      await Promise.all(
        ['account', 'directory'].map((k) =>
          cache.invalidateQueries({ queryKey: [k] }),
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения')
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, change }
}

export function Membership({
  scope,
  target,
  d,
}: {
  scope: 'club' | 'tournament'
  target: string
  d: Directory
}) {
  const u = useAccount()
  const { busy, change, error } = useAccessChange(scope, target)
  const club = scope === 'club'
  const [successor, setSuccessor] = useState('')
  const owner =
    club && !!u.id && d.clubs.find((c) => c.id === target)?.ownerId === u.id
  const successors = owner
    ? d.players.filter(
        (p) =>
          p.id !== u.id && p.clubId === target && u.registered.includes(p.id),
      )
    : []
  const manager = club
    ? u.clubs[target]
    : u.manage[target] || u.organizer[target]
  const entries = u.entries.filter(
    (e) => e.scope === scope && e.target === target,
  )
  const pending = entries.filter((e) => e.status === 'pending')
  const mine = entries.find((e) => e.playerId === u.id && !e.role)
  const label = (id: string) => {
    const p = d.players.find((x) => x.id === id)
    return p ? p.name + ' · @' + p.alias : 'Игрок'
  }
  if (!u.id)
    return (
      <a className="join-link" href="/login">
        Войдите, чтобы подать заявку
      </a>
    )
  const joined = club
    ? owner || target === u.clubId
    : mine?.status === 'accepted'
  return (
    <section className="membership">
      {joined ? (
        <div className="member-actions">
          <span>
            {owner
              ? 'Вы руководитель клуба'
              : club
                ? u.clubJudge[target]
                  ? 'Вы судья клуба'
                  : 'Вы в клубе'
                : 'Заявка на турнир принята'}
          </span>
          {club && (!owner || successors.length > 0) && (
            <>
              {owner && (
                <select
                  aria-label="Новый руководитель"
                  value={successor}
                  onChange={(ev) => setSuccessor(ev.target.value)}
                >
                  <option value="">Передать клуб участнику…</option>
                  {successors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {label(p.id)}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="dir-edit danger"
                disabled={busy || (owner && !successor)}
                onClick={() => {
                  if (
                    window.confirm(
                      owner
                        ? 'Передать управление игроку ' +
                            label(successor) +
                            ' и покинуть клуб?'
                        : 'Покинуть клуб? Для возвращения потребуется новая заявка.',
                    )
                  )
                    void change('leave', owner ? successor : '')
                }}
              >
                Покинуть клуб
              </button>
            </>
          )}
          {owner && !successors.length && (
            <small>
              Для выхода передайте клуб другому участнику с аккаунтом. Сейчас
              таких участников нет.
            </small>
          )}
        </div>
      ) : mine?.status === 'pending' ? (
        <span>Заявка на рассмотрении</span>
      ) : club && u.clubId ? (
        <small>Вы уже состоите в другом клубе</small>
      ) : (
        <Button
          disabled={busy}
          className="dir-edit"
          onClick={() => change('apply')}
        >
          {mine?.status === 'rejected'
            ? 'Подать заявку повторно'
            : club
              ? 'Вступить в клуб'
              : 'Подать заявку на турнир'}
        </Button>
      )}
      {manager && (
        <details className="app-panel">
          <summary>Заявки · {pending.length}</summary>
          {!pending.length && <p>Новых заявок нет</p>}
          {pending.map((e) => (
            <div key={e.playerId} className="member-line">
              <b>{label(e.playerId)}</b>
              <button
                disabled={busy}
                onClick={() => change('accept', e.playerId)}
              >
                Принять
              </button>
              <button
                disabled={busy}
                onClick={() => change('reject', e.playerId)}
              >
                Отклонить
              </button>
            </div>
          ))}
          {!club && (
            <>
              <p>
                Допущены по заявкам ·{' '}
                {entries
                  .filter((e) => e.status === 'accepted')
                  .map((e) => label(e.playerId))
                  .join(', ') || 'пока никого'}
              </p>
            </>
          )}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
