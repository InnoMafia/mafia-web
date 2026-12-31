import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type MouseEventHandler, type ReactNode } from 'react'
import { z } from 'zod'
import { Popover } from '@base-ui/react/popover'
import {
  LogOut,
  UserRound,
  Shield,
  Settings,
  ShoppingBag,
  X,
} from '@/components/icons'
import { inAdmin, hasPanel } from './management'
import { Button } from '@/components/ui/button'
import { client } from '../games/game-api'
import { useDirectory, type Directory } from '../directory/api'
import './account.css'
import '../directory/appearance.css'

const flags = z.record(z.string(), z.boolean())
const grant = z.object({
  scope: z.string(),
  target: z.string(),
  playerId: z.string(),
  label: z.string(),
  permissions: z.array(z.string()),
  expiresAt: z.string().optional(),
  untilFinish: z.boolean().default(false),
})
export type Grant = z.infer<typeof grant>
const shopSetting = z.object({
  deleted: z.boolean().default(false),
  frameStyle: z.string().default(''),
  title: z.string(),
  color: z.string(),
  price: z.int().positive(),
  hidden: z.boolean(),
  revision: z.int(),
})
export type ShopSetting = z.infer<typeof shopSetting>
const accountSchema = z.object({
  shop: z.record(z.string(), shopSetting).default({}),
  avatarFrame: z.string().optional(),
  permissions: z.record(z.string(), z.array(z.string())).default({}),
  grants: z.array(grant).default([]),
  id: z.string(),
  alias: z.string(),
  admin: z.boolean(),
  email: z.string().optional(),
  clubId: z.string(),
  clubs: flags,
  clubJudge: flags,
  organizer: flags,
  manage: flags,
  judge: flags,
  referee: z.record(z.string(), z.number()).default({}),
  operator: flags,
  aliasAvailable: z.record(z.string(), z.string()).default({}),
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
export function useAccountQuery(refresh = false) {
  return useQuery({
    queryKey: ['account'],
    queryFn: async () => {
      const { data } = await client.GET('/api/v1/account')
      return accountSchema.parse(data?.data)
    },
    staleTime: 15000,
    refetchInterval: refresh ? 30000 : 60000,
  })
}
export function useAccount(refresh = false) {
  return useAccountQuery(refresh).data ?? empty
}
// The API grants global club and event rights to site administrators.
// Outside the panel, show only their own roles.
export function useManagement() {
  const account = useAccount()
  const { data } = useDirectory()
  if (inAdmin || !account.admin) return account
  const clubs: Record<string, boolean> = {}
  const manage: Record<string, boolean> = {}
  const judge: Record<string, boolean> = {}
  const operator: Record<string, boolean> = {}
  for (const club of data?.clubs ?? []) {
    if (club.ownerId === account.id && account.clubs[club.id])
      clubs[club.id] = true
  }
  for (const event of data?.events ?? []) {
    if (clubs[event.clubId] && account.manage[event.id]) manage[event.id] = true
    if (manage[event.id] && account.operator[event.id])
      operator[event.id] = true
    if (
      (manage[event.id] ||
        (event.kind === 'ratings' && account.clubJudge[event.clubId])) &&
      account.judge[event.id]
    )
      judge[event.id] = true
  }
  for (const entry of account.entries) {
    if (
      entry.playerId === account.id &&
      entry.role === 'operator' &&
      entry.status === 'assigned' &&
      account.operator[entry.target]
    )
      operator[entry.target] = true
    if (
      entry.scope !== 'club' &&
      entry.playerId === account.id &&
      (entry.role === 'judge' || entry.role === 'organizer') &&
      entry.status === 'assigned' &&
      account.judge[entry.target]
    )
      judge[entry.target] = true
  }
  return { ...account, clubs, manage, judge, operator }
}

export function AccountNav({
  onNavigate,
}: {
  onNavigate?: MouseEventHandler<HTMLAnchorElement>
}) {
  const user = useAccount(true)
  const [failed, setFailed] = useState(false)
  if (!user.id)
    return (
      <a href="/login" onClick={onNavigate}>
        <UserRound />
        Войти
      </a>
    )
  return (
    <Popover.Root>
      <Popover.Trigger
        className="nav-avatar"
        data-frame={user.avatarFrame}
        aria-label="Меню аккаунта"
        title={'@' + user.alias}
      >
        <Avatar
          scope="player"
          id={user.id}
          fallback={user.alias.slice(0, 1).toUpperCase()}
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={10} className="z-50">
          <Popover.Popup className="nav-popup">
            <Popover.Title>@{user.alias}</Popover.Title>
            <a href={'/players/' + user.alias} onClick={onNavigate}>
              <UserRound />
              Профиль
            </a>
            <a href="/shop" onClick={onNavigate}>
              <ShoppingBag />
              Магазин
            </a>
            <a
              href={'/players/' + user.alias + '/settings'}
              onClick={onNavigate}
            >
              <Settings />
              Настройки
            </a>
            {hasPanel(user) && (
              <a href="/admin" onClick={onNavigate}>
                <Shield />
                Админ-панель
              </a>
            )}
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
              {failed ? 'Повторить выход' : 'Выйти'}
            </button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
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
  scope: 'club' | 'rating' | 'tournament' | 'site',
  target: string,
) {
  const cache = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function change(
    action: string,
    playerId = '',
    role = '',
    grant?: Pick<Grant, 'permissions' | 'expiresAt' | 'untilFinish'>,
  ) {
    setBusy(true)
    setError('')
    try {
      const res = await client.POST('/api/v1/access', {
        body: { action, scope, target, playerId, role, ...grant },
      })
      if (!res.response.ok)
        throw Error(res.error?.message ?? 'Не удалось сохранить')
      await Promise.all(
        ['account', 'directory', 'clubLog', 'games', 'admin', 'tournament'].map(
          (k) => cache.invalidateQueries({ queryKey: [k] }),
        ),
      )
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения')
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, change }
}

export function Membership({ target, d }: { target: string; d: Directory }) {
  const scope = 'club'
  const u = useManagement()
  const { busy, change, error } = useAccessChange(scope, target)
  const club = d.clubs.find((c) => c.id === target)
  const owner = !!u.id && club?.ownerId === u.id
  const successors = owner
    ? d.players.filter(
        (p) =>
          p.id !== u.id && p.clubId === target && u.registered.includes(p.id),
      )
    : []
  const entries = u.entries.filter(
    (e) => e.scope === scope && e.target === target,
  )
  const mine = entries.find((e) => e.playerId === u.id && !e.role)
  if (!u.id)
    return (
      <a
        className="join-link dir-edit"
        href={club ? '/login?club=' + encodeURIComponent(club.alias) : '/login'}
      >
        Вступить
      </a>
    )
  if (owner || target === u.clubId)
    return (
      <LeaveClub owner={owner} successors={successors} target={target} d={d} />
    )
  return (
    <section className="membership">
      {!inAdmin &&
        (mine?.status === 'pending' ? (
          <div className="member-actions">
            <span>Заявка на рассмотрении</span>
            <button
              type="button"
              className="dir-edit"
              disabled={busy}
              onClick={() => change('withdraw')}
            >
              Отозвать заявку
            </button>
          </div>
        ) : u.clubId ? (
          <small>Вы уже состоите в другом клубе</small>
        ) : (
          <Button
            disabled={busy}
            className="dir-edit"
            onClick={() => change('apply')}
          >
            {mine?.status === 'rejected'
              ? 'Подать заявку повторно'
              : 'Вступить в клуб'}
          </Button>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function LeaveClub({
  owner,
  successors,
  target,
  d,
}: {
  owner: boolean
  successors: Directory['players']
  target: string
  d: Directory
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState('')
  const { change, busy, error } = useAccessChange('club', target)
  const empty = owner && !successors.length
  const club = d.clubs.find((c) => c.id === target)!
  return (
    <div className="club-exit">
      <button
        className="exit-trigger"
        aria-label="Покинуть клуб"
        title="Покинуть клуб"
        type="button"
        onClick={() => {
          select('')
          ref.current?.showModal()
        }}
      >
        <LogOut size={17} />
        <span>Покинуть клуб</span>
      </button>
      <dialog
        ref={ref}
        className="dir-dialog leave-dialog"
        aria-label="Покинуть клуб"
        onCancel={(ev) => {
          if (busy) ev.preventDefault()
        }}
      >
        <form
          onSubmit={async (ev) => {
            ev.preventDefault()
            if (
              busy ||
              empty ||
              (owner && !successors.some((p) => p.id === selected))
            )
              return
            if (await change('leave', owner ? selected : ''))
              location.assign('/clubs/' + club.alias)
          }}
        >
          <div className="dir-line">
            <h2>Покинуть клуб?</h2>
            <button
              type="button"
              aria-label="Закрыть"
              disabled={busy}
              onClick={() => ref.current?.close()}
            >
              <X size={19} />
            </button>
          </div>
          <p>
            {empty
              ? 'Передать клуб пока некому. Сначала примите в клуб хотя бы одного игрока с активным аккаунтом.'
              : owner
                ? 'Выберите нового руководителя. После передачи клуба вы выйдете из состава.'
                : 'Для возвращения в клуб потребуется новая заявка.'}
          </p>
          {owner && !empty && (
            <div
              className="successor-options"
              role="radiogroup"
              aria-label="Новый руководитель"
            >
              {successors.map((p) => (
                <label
                  className="player-strip"
                  data-background={p.appearance.background}
                  key={p.id}
                >
                  <span className="deck-icon" data-frame={p.appearance.frame}>
                    <Avatar
                      scope="player"
                      id={p.id}
                      fallback={Array.from(p.name)[0]}
                    />
                  </span>
                  <span>
                    <b data-nick={p.appearance.nicknameColor}>{p.name}</b>
                    <small>@{p.alias}</small>
                  </span>
                  <input
                    type="radio"
                    name="successor"
                    value={p.id}
                    required
                    disabled={busy}
                    checked={selected === p.id}
                    onChange={() => select(p.id)}
                  />
                </label>
              ))}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="settings-save">
            <button
              type="button"
              className="dir-edit"
              disabled={busy}
              onClick={() => ref.current?.close()}
            >
              Отмена
            </button>
            {empty ? (
              <a
                className="dir-edit"
                href={'/clubs/' + club.alias + '/applications'}
              >
                К заявкам
              </a>
            ) : (
              <button
                className="dir-edit danger"
                type="submit"
                disabled={
                  busy || (owner && !successors.some((p) => p.id === selected))
                }
              >
                {owner ? 'Передать и выйти' : 'Покинуть клуб'}
              </button>
            )}
          </div>
        </form>
      </dialog>
    </div>
  )
}
