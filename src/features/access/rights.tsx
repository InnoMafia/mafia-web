import { searchPlaceholder } from '@/lib/search'
import { InfoHint } from '@/components/info-hint'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Check,
  ChevronRight,
  Plus,
  Settings2,
  Trash2,
  X,
} from '@/components/icons'
import { z } from 'zod'
import { client } from '../games/game-api'
import { matchPlayer, type Directory, type Profile } from '../directory/api'
import { useAccessChange, useManagement, Avatar, type Grant } from './account'
import { clubRight, eventRight } from './management'
import './rights.css'

type Scope = 'club' | 'rating' | 'tournament' | 'site'
const common = {
  play: 'Проводить игры',
  own: 'Исправлять свои игры',
  edit: 'Исправлять любые игры',
  annul: 'Аннулировать и возвращать в зачёт',
}
const cup = {
  broadcast: 'Управлять трансляциями турниров',
  members: 'Менять состав участников',
  stages: 'Настраивать стадии',
  generate: 'Создавать игры и очищать незавершённые',
  seat: 'Генерировать и редактировать рассадку',
  officials: 'Назначать судей на столы',
  publish: 'Публиковать и скрывать результаты',
}
const site = {
  users: 'Блокировать и разблокировать игроков',
  profiles: 'Редактировать профили и алиасы',
  restore: 'Восстанавливать из корзины',
  transfer: 'Передавать клубы',
  merge: 'Объединять профили',
  games: 'Исправлять результаты игр',
  annul: 'Аннулировать и возвращать в зачёт',
  log: 'Читать журнал сайта',
}
const event = {
  settings: 'Редактировать настройки',
  finish: 'Завершать и возобновлять',
  delete: 'Удалять',
  staff: 'Назначать администраторов',
}
const club = {
  review: 'Рассматривать заявки',
  remove: 'Исключать участников',
  staff: 'Назначать администраторов',
  settings: 'Изменять информацию',
  log: 'Читать журнал клуба',
}
function groups(scope: Scope): [string, Record<string, string>][] {
  if (scope === 'site') return [['Администрирование сайта', site]]
  const list: [string, Record<string, string>][] = []
  if (scope === 'club') list.push(['Клуб', club])
  list.push([scope === 'club' ? 'Игры клуба' : 'Игры', common])
  if (scope === 'club') {
    for (const [key, name] of [
      ['rating', 'Рейтинги'],
      ['tournament', 'Турниры'],
    ])
      list.push([
        name,
        {
          [key + '.create']: 'Создавать',
          [key + '.settings']: event.settings,
          [key + '.finish']: event.finish,
          [key + '.delete']: event.delete,
        },
      ])
  } else list.push([scope === 'rating' ? 'Рейтинг' : 'Турнир', event])
  if (scope === 'tournament' || scope === 'club')
    list.push(['Проведение турниров', cup])
  return list
}
function defaults(scope: Scope, keys: string[]): Record<string, string[]> {
  if (scope === 'site')
    return {
      Модератор: ['users'],
      'Техническая поддержка': ['profiles', 'restore', 'merge'],
      'Спортивный администратор': ['games', 'annul'],
    }
  return {
    Судья: ['play', 'own'],
    ...(scope === 'club' ? { Модератор: ['review', 'remove'] } : {}),
    ...(scope === 'rating' ? {} : { Оператор: ['broadcast'] }),
    Организатор: keys.filter(
      (k) =>
        ![
          'annul',
          'log',
          'broadcast',
          'staff',
          'remove',
          'review',
          'delete',
          'rating.delete',
          'tournament.delete',
        ].includes(k) && !(scope === 'club' && k === 'settings'),
    ),
    Администратор: keys.filter((k) => k !== 'annul'),
  }
}
const legacy: Record<string, string> = {
  judge: 'Судья',
  operator: 'Оператор',
  organizer: 'Организатор',
}
function idLabel(p: Profile) {
  return p.name + ' · @' + p.alias
}
function localDate(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
function Identity({ p }: { p: Profile }) {
  return (
    <span
      className="grant-person player-strip"
      data-background={p.appearance.background}
    >
      <span className="deck-icon" data-frame={p.appearance.frame}>
        <Avatar scope="player" id={p.id} fallback={Array.from(p.name)[0]} />
      </span>
      <span>
        <span data-nick={p.appearance.nicknameColor}>{p.name}</span>
        <small>@{p.alias}</small>
      </span>
    </span>
  )
}

type Props = { scope: Scope; target: string; d: Directory; exclude?: string[] }
export function grantPolicy(
  user: ReturnType<typeof useManagement>,
  scope: Scope,
  target: string,
) {
  const assigned = user.grants.filter(
    (g) => g.scope === scope && g.target === target,
  )
  const byID = new Map(
    assigned.filter((g) => g.playerId).map((g) => [g.playerId, g]),
  )
  const levels = groups(scope)
  const keys = levels.flatMap(([, group]) => Object.keys(group))
  const full =
    scope === 'site'
      ? user.admin
      : scope === 'club'
        ? user.clubs[target]
        : user.manage[target]
  const permitted = (key: string) =>
    !!full ||
    (scope === 'club'
      ? clubRight(user, target, key)
      : eventRight(user, target, key))
  const old = user.entries.filter(
    (e) => e.scope === scope && e.target === target && e.status === 'assigned',
  )
  for (const entry of old) {
    const was = byID.get(entry.playerId)
    const name = legacy[entry.role] || 'Администратор'
    const original =
      entry.role === 'operator'
        ? ['broadcast']
        : entry.role === 'organizer'
          ? keys.filter((k) => k !== 'broadcast' && k !== 'annul')
          : scope === 'club'
            ? ['review', 'rating.create', 'play', 'own', 'edit']
            : [
                'play',
                'own',
                'edit',
                ...(scope === 'tournament'
                  ? [
                      'members',
                      'stages',
                      'generate',
                      'seat',
                      'officials',
                      'finish',
                    ]
                  : []),
              ]
    byID.set(entry.playerId, {
      scope,
      target,
      playerId: entry.playerId,
      label: was ? was.label + ' · ' + name : name,
      permissions: [...new Set([...(was?.permissions ?? []), ...original])],
      untilFinish: false,
    })
  }
  const templates = assigned.filter((g) => !g.playerId)
  const options = [
    ...Object.entries(defaults(scope, keys)).map(([label, permissions]) => ({
      label,
      permissions,
      custom: false,
    })),
    ...templates.map((t) => ({ ...t, custom: true })),
  ].filter((t) => t.permissions.every(permitted))
  const canEdit = (g: Grant) =>
    g.playerId !== user.id &&
    (full ||
      (!old.some((e) => e.playerId === g.playerId) &&
        g.permissions.every(permitted)))
  const registered = new Set(user.registered)
  const eligible = (p: Profile) =>
    registered.has(p.id) &&
    p.id !== user.id &&
    (scope !== 'club' || p.clubId === target)
  return {
    scope,
    target,
    byID,
    canEdit,
    eligible,
    levels,
    options,
    permitted,
    templates,
  }
}

export function RightsPanel({ scope, target, d, exclude = [] }: Props) {
  const user = useManagement()
  const { busy, change, error } = useAccessChange(scope, target)
  const [editing, setEditing] = useState<Profile | null>()
  const policy = grantPolicy(user, scope, target)
  const { byID, canEdit, eligible } = policy
  const parent =
    scope === 'club' ? target : d.events.find((e) => e.id === target)?.clubId
  const owner =
    scope === 'site' ? '' : d.clubs.find((c) => c.id === parent)?.ownerId
  const staff = d.players.filter((p) => byID.has(p.id) && p.id !== owner)
  const candidates = d.players.filter(
    (p) =>
      eligible(p) &&
      p.id !== owner &&
      !exclude.includes(p.id) &&
      !byID.has(p.id),
  )
  return (
    <div className="grant-list app-panel">
      <header>
        <h2>
          {scope === 'site'
            ? 'Администраторы с выбранными правами'
            : 'Администраторы'}
          {scope !== 'club' && scope !== 'site' && (
            <InfoHint label="Где изменить права">
              Здесь показаны прямые назначения. Права, полученные через клуб,
              меняются в клубе.
            </InfoHint>
          )}
        </h2>
        <button
          type="button"
          className="dir-edit"
          onClick={() => setEditing(null)}
        >
          <Plus size={16} />
          Добавить
        </button>
      </header>
      {staff.map((p) => {
        const g = byID.get(p.id)!
        return (
          <div className="grant-line" key={p.id}>
            <a href={'/players/' + p.alias}>
              <Identity p={p} />
            </a>
            <div className="grant-summary">
              {g.label}
              {g.untilFinish ? (
                <small>До завершения</small>
              ) : g.expiresAt ? (
                <small>До {new Date(g.expiresAt).toLocaleString('ru')}</small>
              ) : null}
            </div>
            {canEdit(g) && (
              <div className="grant-actions">
                <button
                  type="button"
                  title="Изменить права"
                  aria-label={'Изменить права · ' + p.alias}
                  onClick={() => setEditing(p)}
                >
                  <Settings2 />
                </button>
                <button
                  type="button"
                  className="danger"
                  aria-label={'Снять права · ' + p.alias}
                  title="Снять права"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Снять назначение у ' + idLabel(p) + '?')) {
                      void change('unassign', p.id)
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            )}
          </div>
        )
      })}
      {!staff.length && <p className="deck-empty">Пока нет назначений</p>}
      {error && <p role="alert">{error}</p>}
      {editing !== undefined && (
        <RightsDialog
          policy={policy}
          initialPlayer={editing ?? undefined}
          candidates={candidates}
          closed={d.events.find((e) => e.id === target)?.closed}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  )
}

export function RightsDialog({
  policy,
  initialPlayer,
  candidates = [],
  closed,
  onClose,
}: {
  policy: ReturnType<typeof grantPolicy>
  initialPlayer?: Profile
  candidates?: Profile[]
  closed?: boolean
  onClose: () => void
}) {
  const { scope, target, levels, options, permitted, templates, byID } = policy
  const { busy, change, error } = useAccessChange(scope, target)
  const current = initialPlayer && byID.get(initialPlayer.id)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const [query, search] = useState('')
  const [player, pick] = useState(initialPlayer)
  const [items, setItems] = useState<string[]>(current?.permissions ?? [])
  const [label, setLabel] = useState(current?.label ?? '')
  const [preset, setPreset] = useState('')
  const [end, setEnd] = useState(
    current?.untilFinish ? 'finish' : current?.expiresAt ? 'date' : 'never',
  )
  const [deadline, setDeadline] = useState(localDate(current?.expiresAt))
  const [note, setNote] = useState('')
  const matches = player ? [] : candidates.filter((p) => matchPlayer(p, query))
  const choose = (value: string) => {
    setPreset(value)
    setNote('')
    if (!value) {
      setLabel('')
      return
    }
    const chosen = options[Number(value)]
    setItems(chosen.permissions)
    setLabel(chosen.label)
  }
  const expire = end === 'date' && deadline ? new Date(deadline) : null
  async function submit(action: string) {
    if (!player) return
    setNote('')
    const ok = await change(action, player.id, label.trim() || 'Своя роль', {
      permissions: items,
      untilFinish: end === 'finish',
      expiresAt: expire?.toISOString(),
    })
    if (ok) {
      if (action === 'assign') dialog.current?.close()
      else {
        setPreset('')
        setNote(
          action === 'saveTemplate'
            ? 'Шаблон сохранён'
            : 'Шаблон удалён. Назначения сохранены.',
        )
      }
    }
  }
  return (
    <dialog
      ref={dialog}
      className="dir-dialog grant-dialog grant-list"
      onClose={onClose}
      aria-label="Права администратора"
    >
      <header>
        <h2>{player ? 'Права администратора' : 'Назначить администратора'}</h2>
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </header>
      {!player ? (
        <div className="grant-picker">
          <input
            aria-label="Поиск игрока"
            type="search"
            placeholder={searchPlaceholder}
            value={query}
            onChange={(ev) => search(ev.target.value)}
          />
          {matches.slice(0, 60).map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => {
                pick(p)
                dialog.current?.scrollTo(0, 0)
              }}
            >
              <Identity p={p} />
              <ChevronRight size={16} />
            </button>
          ))}
          {!matches.length && (
            <p className="deck-empty">
              {scope === 'club'
                ? 'Нет подходящих участников с аккаунтом'
                : 'Нет подходящих игроков с аккаунтом'}
            </p>
          )}
        </div>
      ) : (
        <>
          <section className="grant-content">
            <Identity p={player} />
            <div className="grant-fields">
              <label>
                Роль
                <select value={preset} onChange={(e) => choose(e.target.value)}>
                  <option value="">Своя роль</option>
                  {options.map((t, i) => (
                    <option key={i} value={i}>
                      {t.label}
                      {t.custom ? ' · свой шаблон' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Срок
                <select value={end} onChange={(e) => setEnd(e.target.value)}>
                  <option value="never">Бессрочно</option>
                  <option value="date">До даты</option>
                  {(scope === 'rating' || scope === 'tournament') &&
                    !closed && <option value="finish">До завершения</option>}
                </select>
              </label>
            </div>
            {end === 'date' && (
              <label>
                Дата и время на этом устройстве
                <input
                  type="datetime-local"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </label>
            )}
            {levels.map(([title, group]) => {
              const visible = Object.entries(group).filter(([k]) =>
                permitted(k),
              )
              return visible.length ? (
                <fieldset key={title}>
                  <legend>{title}</legend>
                  {visible.map(([key, text]) => (
                    <label key={key}>
                      <input
                        type="checkbox"
                        checked={items.includes(key)}
                        onChange={(e) => {
                          setPreset('')
                          setNote('')
                          if (preset) setLabel('')
                          setItems(
                            e.target.checked
                              ? [...items, key]
                              : items.filter((i) => i !== key),
                          )
                        }}
                      />
                      {text}
                    </label>
                  ))}
                </fieldset>
              ) : null
            })}
            <label>
              Название роли
              <input
                value={label}
                maxLength={50}
                placeholder="Своя роль"
                onChange={(e) => {
                  setLabel(e.target.value)
                  setPreset('')
                  setNote('')
                }}
              />
            </label>
            <div className="grant-actions">
              <button
                type="button"
                disabled={!items.length || !label.trim() || busy}
                onClick={() => {
                  if (
                    !templates.some((t) => t.label === label.trim()) ||
                    confirm('Заменить шаблон? Ранее выданные права сохранятся.')
                  )
                    void submit('saveTemplate')
                }}
              >
                Сохранить шаблон
              </button>
              {templates.some((t) => t.label === label.trim()) && (
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Удалить шаблон?')) void submit('dropTemplate')
                  }}
                >
                  Удалить шаблон
                </button>
              )}
            </div>
          </section>
          <footer>
            {note && <small>{note}</small>}
            {error && <p role="alert">{error}</p>}
            <button
              type="button"
              className="app-primary"
              disabled={busy || !items.length || (end === 'date' && !expire)}
              onClick={() => void submit('assign')}
            >
              <Check size={17} />
              Сохранить права
            </button>
          </footer>
        </>
      )}
    </dialog>
  )
}

const logSchema = z.object({
  log: z.array(
    z.object({
      id: z.number(),
      actor: z.string(),
      target: z.string(),
      happened: z.string(),
      entity: z.string(),
      operation: z.string(),
      status: z.string(),
      label: z.string(),
      player: z.string(),
      reason: z.string(),
      game: z.string().nullish(),
    }),
  ),
})
const entities: Record<string, string> = {
  delegations: 'Права',
  role_templates: 'Шаблон',
  players: 'Участник',
  events: 'Соревнование',
  applications: 'Заявка',
  games: 'Игра',
  event_staff: 'Команда',
  clubs: 'Клуб',
  media: 'Логотип',
}
const actions: Record<string, string> = {
  INSERT: 'добавление',
  UPDATE: 'изменение',
  DELETE: 'удаление',
  excluded: 'аннулирована',
  included: 'возвращена в зачёт',
  accepted: 'принята',
  pending: 'на рассмотрении',
  rejected: 'отклонена',
}
export function ClubLog({ target, d }: { target: string; d: Directory }) {
  const { data, error } = useQuery({
    queryKey: ['clubLog', target],
    queryFn: async () => {
      const res = await client.POST('/api/v1/access', {
        body: { action: 'clubLog', scope: 'club', target },
      })
      if (!res.response.ok) throw Error('Не удалось загрузить журнал')
      return logSchema.parse(res.data?.data).log
    },
  })
  return (
    <section className="app-panel grant-list">
      <header>
        <h2>Журнал клуба</h2>
      </header>
      {error && <p role="alert">{error.message}</p>}
      {!data?.length && !error && (
        <p className="deck-empty">{data ? 'Пока нет действий' : 'Загрузка…'}</p>
      )}
      {data?.map((row) => {
        const who = d.players.find((p) => p.id === row.actor)?.name ?? 'Система'
        const what =
          d.events.find((e) => e.id === row.target)?.name ??
          d.players.find((p) => p.id === (row.player || row.target))?.name
        return (
          <div className="grant-log" key={row.id}>
            <b>{who}</b>
            <span>
              {[
                entities[row.entity],
                row.game,
                actions[row.status || row.operation],
                what,
                row.label,
                row.reason,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <small>{new Date(row.happened).toLocaleString('ru')}</small>
          </div>
        )
      })}
    </section>
  )
}
