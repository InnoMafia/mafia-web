import { request, type Command } from './request'
import { AliasInput } from '@/components/alias-input'
import { site, hasPanel } from '../access/management'
import { RightsPanel } from '../access/rights'
import { Annul } from '../games/annul'
import { matchesSearch, searchPlaceholder } from '@/lib/search'
import { useState, type ReactNode } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  LayoutDashboard,
  Megaphone,
  ShoppingBag,
  Coins,
  Users,
  Building2,
  ChartColumn,
  Trophy,
  Gamepad2,
  ShieldCheck,
  History,
  Trash2,
  ArrowLeft,
  Merge,
  ChevronRight,
  Search,
  ArrowRightLeft,
} from '@/components/icons'
import { Brand } from '@/components/brand'
import { useAccount } from '../access/account'
import { Editor } from '../directory/editor'
import { type Directory, eventLink } from '../directory/api'
import { type GameSummary, judgePath } from '../games/game-api'
import { NewsEditor } from '../news/news-editor'
import { ShopEditor } from './shop-editor'
import { Wallets } from './wallets'
import './admin.css'
import './shop-admin.css'

const sections = [
  ['', 'Обзор', LayoutDashboard],
  ['news', 'Новости', Megaphone],
  ['shop', 'Магазин', ShoppingBag],
  ['balances', 'Балансы', Coins],
  ['players', 'Пользователи', Users],
  ['roles', 'Роли и права', ShieldCheck],
  ['merge', 'Объединение профилей', Merge],
  ['transfer', 'Передача клуба', ArrowRightLeft],
  ['clubs', 'Клубы', Building2],
  ['elo', 'Elo', Trophy],
  ['ratings', 'Рейтинги', ChartColumn],
  ['tournaments', 'Турниры', Trophy],
  ['games', 'Игры', Gamepad2],
  ['log', 'Журнал действий', History],
  ['trash', 'Корзина', Trash2],
] as const
const overview = z.object({
  users: z.array(
    z.object({
      id: z.string(),
      email: z.string(),
      admin: z.boolean(),
      blocked: z.boolean(),
    }),
  ),
  trash: z.array(
    z.object({
      kind: z.string(),
      id: z.string(),
      name: z.string(),
      removed: z.string(),
      takenAlias: z.string().optional(),
    }),
  ),
})
const historySchema = z.object({
  log: z.array(
    z.object({
      id: z.number(),
      happened: z.string(),
      actor: z.string(),
      alias: z.string(),
      entity: z.string(),
      target: z.string(),
      operation: z.string(),
      previous: z.unknown(),
      current_value: z.unknown(),
    }),
  ),
})
const entities: Record<string, string> = {
  shop_catalog: 'Магазин',
  site_news: 'Новость',
  games: 'Игра',
  clubs: 'Клуб',
  players: 'Профиль',
  accounts: 'Аккаунт',
  events: 'Событие',
  event_staff: 'Назначение',
  delegations: 'Права',
  role_templates: 'Шаблон роли',
  applications: 'Заявка',
  media: 'Изображение',
  game: 'Игра',
  club: 'Клуб',
  ratings: 'Рейтинг',
  tournaments: 'Турнир',
}
const operations: Record<string, string> = {
  UPDATE: 'Изменение',
  INSERT: 'Создание',
  DELETE: 'Удаление',
}
const date = (v: string) => new Date(v).toLocaleString('ru-RU')
const auditFields: Record<string, string> = {
  price: 'Цена',
  deleted: 'Удалено',
  frame_style: 'Стиль рамки',
  hidden: 'Скрыто',
  color: 'Цвет',
  title: 'Название',
  category: 'Категория',
  pinned: 'Закреплено',
  published_at: 'Дата публикации',
  updated_at: 'Дата изменения',
  link: 'Ссылка',
  name: 'Название или ник',
  permissions: 'Разрешения',
  label: 'Роль',
  until_finish: 'До завершения',
  expires_at: 'Срок',
  annul_reason: 'Причина',
  city: 'Город',
  alias: 'Alias',
  email: 'Почта',
  blocked: 'Блокировка',
  admin: 'Администратор',
  owner_id: 'Руководитель',
  club_id: 'Клуб',
  elo_verified: 'Зачёт Elo',
  club_judge: 'Судья клуба',
  role: 'Роль',
  player_id: 'Игрок',
  event_id: 'Событие',
  status: 'Статус',
  method: 'Подсчёт',
  ci_enabled: 'Компенсация Ci',
  description: 'Описание',
  deleted_at: 'В корзине с',
  merged_into: 'Основной профиль',
  outcome: 'Результат',
  excluded: 'Вне зачёта',
  number: 'Номер',
  revision: 'Версия',
  players: 'Состав и баллы',
  roster: 'Рассадка',
  rounds: 'Туры',
  kind: 'Тип',
  scope: 'Раздел',
  version: 'Версия',
  target: 'Объект',
  alias_available_at: 'Следующая смена alias',
  created_at: 'Создано',
}
function Values({ value }: { value: unknown }) {
  if (!value || typeof value !== 'object') return <p>—</p>
  return (
    <dl>
      {Object.entries(value)
        .filter(([key]) => !['workspace', 'id', 'minimum'].includes(key))
        .map(([key, v]) => (
          <div key={key}>
            <dt>{auditFields[key] ?? key}</dt>
            <dd>
              {typeof v === 'boolean' ? (
                v ? (
                  'Да'
                ) : (
                  'Нет'
                )
              ) : Array.isArray(v) ? (
                <pre>{JSON.stringify(v, null, 2)}</pre>
              ) : (
                String(v ?? '—')
              )}
            </dd>
          </div>
        ))}
    </dl>
  )
}
function Log({ d, games }: { d: Directory; games: GameSummary[] }) {
  const names = new Map([
    ...d.players.map((p) => [p.id, '@' + p.alias] as const),
    ...d.clubs.map((c) => [c.id, c.name] as const),
    ...d.events.map((e) => [e.id, e.name] as const),
    ...games.map(
      (g) =>
        [
          g.id,
          '№ ' +
            g.number +
            ' ' +
            d.events.find((e) => e.id === g.eventId)?.name,
        ] as const,
    ),
  ])

  const [pages, setPages] = useState<string[]>([])
  const before = pages.at(-1)
  const { data, error } = useQuery({
    queryKey: ['admin', 'log', before],
    queryFn: async () =>
      historySchema.parse(await request({ action: 'log', before })),
  })
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p>Загрузка…</p>
  return (
    <>
      <div className="admin-list">
        {!data.log.length && <p>Записей пока нет</p>}
        {data.log.map((row) => (
          <details key={row.id}>
            <summary>
              <strong>
                {entities[row.entity]} {names.get(row.target)}{' '}
                {operations[row.operation]}
              </strong>{' '}
              {row.alias ? '@' + row.alias : row.actor || 'Система'}{' '}
              <small>{date(row.happened)}</small>
            </summary>
            <small>ID объекта {row.target}</small>
            {row.actor && <small>ID автора {row.actor}</small>}
            <div className="admin-grid">
              {[row.previous, row.current_value].map((value, i) => (
                <div key={i}>
                  <b>{i ? 'Стало' : 'Было'}</b>
                  <Values value={value} />
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
      <div className="account-actions">
        <button
          className="dir-edit"
          disabled={!pages.length}
          onClick={() => setPages(pages.slice(0, -1))}
        >
          Новее
        </button>
        <button
          className="dir-edit"
          disabled={data.log.length < 50}
          onClick={() => setPages([...pages, String(data.log.at(-1)?.id)])}
        >
          Старее
        </button>
      </div>
    </>
  )
}

export function AdminPanel({
  section = '',
  detail,
  d,
  games,
  children,
}: {
  section?: string
  detail?: string
  d: Directory
  games: GameSummary[]
  children: ReactNode
}) {
  const me = useAccount()
  const cache = useQueryClient()
  const [query, setQuery] = useState('')
  const [source, setSource] = useState('')
  const [target, setTarget] = useState('')
  const [group, setGroup] = useState('')
  const { data, error } = useQuery({
    queryKey: ['admin', 'overview', me.id],
    queryFn: async () => overview.parse(await request({ action: 'list' })),
    enabled: hasPanel(me) && !['shop', 'balances', 'news'].includes(section),
  })
  const mutation = useMutation({
    mutationFn: request,
    retry: false,
    onSuccess: async () => {
      setSource('')
      setTarget('')
      await Promise.all(
        ['admin', 'account', 'directory', 'games'].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      )
    },
  })
  function run(command: Command, question: string) {
    if (!mutation.isPending && window.confirm(question))
      mutation.mutate(command)
  }
  if (!hasPanel(me))
    return (
      <main className="app-shell">
        <Brand />
        <p>
          Админ-панель доступна только администраторам.{' '}
          <a href="/">На главную</a>
        </p>
      </main>
    )
  const accounts = new Map(data?.users.map((u) => [u.id, u]))
  const people = d.players.map((p) => ({ ...p, account: accounts.get(p.id) }))
  const label = (id: string) => {
    const p = people.find((p) => p.id === id)
    return p ? p.name + ' @' + p.alias : 'Не назначен'
  }
  const matched = (...values: string[]) => matchesSearch(query, ...values)
  const results = people.filter((p) =>
    matched(p.name, '@' + p.alias, p.account?.email ?? ''),
  )
  const search = (
    <label className="games-search">
      <Search size={16} />
      <input
        type="search"
        aria-label={
          section === 'elo'
            ? 'Поиск клуба'
            : section === 'games'
              ? 'Поиск игр'
              : 'Поиск пользователей'
        }
        placeholder={searchPlaceholder}
        value={query}
        onChange={(ev) => setQuery(ev.target.value)}
      />
    </label>
  )
  const permitted = (key: string) => {
    if (!key || me.admin) return true
    if (['news', 'shop', 'balances'].includes(key)) return false
    if (key === 'players') return site(me, 'profiles') || site(me, 'users')
    if (key === 'games') return site(me, 'games') || site(me, 'annul')
    return site(me, key === 'trash' ? 'restore' : key)
  }
  const visibleSections = sections.filter(([k]) => permitted(k))
  const current = visibleSections.find(([key]) => key === section)
  const transfer = section === 'transfer'
  const selected = d.clubs.find((c) => c.id === source)
  const eligible = people.filter((p) =>
    transfer
      ? p.account &&
        !p.account.blocked &&
        p.id !== selected?.ownerId &&
        (!p.clubId || p.clubId === selected?.id)
      : p.id !== source &&
        (!accounts.has(source) || (p.account && !p.account.blocked)),
  )
  function content() {
    if (!current) return <p>Раздел не найден</p>
    if (section === 'shop') return <ShopEditor />
    if (section === 'balances') return <Wallets directory={d} />
    if (section === 'news') return <NewsEditor accountId={me.id} />
    if (error) return <p role="alert">{error.message}</p>
    if (!data) return <p>Загрузка…</p>
    if (!section)
      return (
        <>
          <div className="admin-stats">
            {(
              [
                ['players', 'Профили', people.length],
                ['clubs', 'Клубы', d.clubs.length],
                ['games', 'Игры', games.length],
                ['trash', 'В корзине', data.trash.length],
              ] as const
            )
              .filter(([key]) => permitted(key))
              .map(([key, title, n]) => (
                <a key={key} href={'/admin/' + key}>
                  <small>{title}</small>
                  <strong>{n}</strong>
                </a>
              ))}
          </div>
          {!me.admin && (
            <div className="account-actions">
              {visibleSections
                .filter(([k]) => k)
                .map(([k, label]) => (
                  <a key={k} className="dir-edit" href={'/admin/' + k}>
                    {label}
                  </a>
                ))}
            </div>
          )}
          {site(me, 'log') && (
            <>
              <h2>Последние действия</h2>
              <Log d={d} games={games} />
            </>
          )}
        </>
      )
    if (section === 'log') return <Log d={d} games={games} />
    if (section === 'trash')
      return (
        <div className="admin-list">
          {!data.trash.length && <p>Корзина пуста</p>}
          {data.trash.map((t) => (
            <form
              key={t.id}
              className="admin-row"
              onSubmit={(ev) => {
                ev.preventDefault()
                const alias = String(
                  new FormData(ev.currentTarget).get('alias') ?? '',
                )
                  .trim()
                  .replace(/^@/, '')
                  .toLowerCase()
                run(
                  {
                    action:
                      t.kind === 'game'
                        ? 'restoreGame'
                        : t.kind === 'club'
                          ? 'restoreClub'
                          : 'restoreEvent',
                    target: t.id,
                    value: alias || undefined,
                  },
                  'Восстановить «' +
                    t.name +
                    '»' +
                    (alias ? ' с адресом @' + alias : '') +
                    ' вместе со связанными данными?',
                )
              }}
            >
              <div>
                <b>{t.name}</b>
                <small>
                  {entities[t.kind]} {date(t.removed)}
                </small>
              </div>
              {t.takenAlias && (
                <label className="restore-alias">
                  Адрес @{t.takenAlias} уже занят
                  <AliasInput club aria-label="Новый алиас клуба" />
                </label>
              )}
              <button
                type="submit"
                className="dir-edit"
                disabled={mutation.isPending}
              >
                Восстановить
              </button>
            </form>
          ))}
        </div>
      )
    if (section === 'merge' || transfer)
      return (
        <div className="dir-form app-panel">
          <label>
            {transfer ? 'Клуб' : 'Профиль-дубликат'}
            <select
              value={source}
              onChange={(e) => {
                setSource(e.target.value)
                setTarget('')
              }}
            >
              <option value="">
                Выберите {transfer ? 'клуб' : 'дубликат'}
              </option>
              {transfer
                ? d.clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} @{c.alias}
                    </option>
                  ))
                : people
                    .filter((p) => !p.account?.admin && p.id !== me.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {label(p.id)} ({p.stats.games} игр)
                      </option>
                    ))}
            </select>
          </label>
          {transfer && selected && (
            <p>Текущий руководитель {label(selected.ownerId)}</p>
          )}
          <label>
            {transfer ? 'Новый руководитель' : 'Основной профиль'}
            <select
              value={target}
              disabled={!source}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">Выберите игрока</option>
              {eligible.map((p) => (
                <option key={p.id} value={p.id}>
                  {label(p.id)} {p.account?.email || 'Без аккаунта'}
                </option>
              ))}
            </select>
          </label>
          <p>
            {transfer
              ? 'Передать клуб можно его участнику или игроку без клуба. Новый руководитель войдёт в состав автоматически.'
              : 'Игры, статистика и роли перейдут в основной профиль. Дубликат исчезнет из каталога, вход через него будет закрыт. Отменить объединение нельзя.'}
          </p>
          <button
            className="app-primary"
            disabled={!source || !target}
            onClick={() =>
              run(
                { action: section, target: source, value: target },
                transfer
                  ? 'Передать клуб «' +
                      selected?.name +
                      '» игроку ' +
                      label(target) +
                      '?'
                  : 'Объединить ' +
                      label(source) +
                      ' с ' +
                      label(target) +
                      '? Останется ' +
                      label(target) +
                      '.',
              )
            }
          >
            {transfer ? 'Передать клуб' : 'Объединить профили'}
          </button>
        </div>
      )
    if (section === 'elo' && me.admin) {
      const clubs = d.clubs.filter((c) =>
        matched(c.name, '@' + c.alias, c.city),
      )
      return (
        <>
          <p>
            Зачёт действует на всю историю клуба. При изменении статуса Elo всех
            затронутых игроков пересчитывается.
          </p>
          {search}
          <div className="admin-list">
            {clubs.length === 0 && <p>Клубы не найдены</p>}
            {clubs.map((c) => (
              <div key={c.id} className="admin-row">
                <a href={'/clubs/' + c.alias}>
                  {c.name} @{c.alias}
                </a>
                <span
                  className={
                    c.eloVerified ? 'text-primary' : 'text-muted-foreground'
                  }
                >
                  {c.eloVerified ? 'Подтверждён' : 'Вне зачёта'}
                </span>
                <button
                  type="button"
                  className="dir-edit"
                  disabled={mutation.isPending}
                  onClick={() =>
                    run(
                      {
                        action: c.eloVerified ? 'revokeElo' : 'verifyElo',
                        target: c.id,
                      },
                      (c.eloVerified
                        ? 'Исключить из Elo все партии клуба «'
                        : 'Учитывать в Elo все подходящие партии клуба «') +
                        c.name +
                        '»? Рейтинг будет пересчитан с первой игры.',
                    )
                  }
                >
                  {c.eloVerified ? 'Отключить Elo' : 'Подтвердить клуб'}
                </button>
              </div>
            ))}
          </div>
        </>
      )
    }
    if ((section === 'players' && !detail) || section === 'roles') {
      const roles = section === 'roles'
      const rows = results.filter((p) => !roles || p.account)
      return (
        <>
          {roles && (
            <RightsPanel
              scope="site"
              target="site"
              d={d}
              exclude={data.users
                .filter((x) => x.admin || x.blocked)
                .map((x) => x.id)}
            />
          )}
          {roles && (
            <div className="dir-form app-panel">
              <h2>Назначения в клубах и событиях</h2>
              <label>
                Клуб, рейтинг или турнир
                <select
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                >
                  <option value="">Выберите объект</option>
                  {d.clubs.map((c) => (
                    <option key={c.id} value={'/admin/clubs/' + c.alias}>
                      {c.name} (клуб)
                    </option>
                  ))}
                  {d.events.map((e) => (
                    <option key={e.id} value={'/admin' + eventLink(e)}>
                      {e.name} ({entities[e.kind]})
                    </option>
                  ))}
                </select>
              </label>
              {group && (
                <a href={group + '/team'}>Назначить админов и команду ↗</a>
              )}
              <a href="/admin/transfer">Сменить руководителя клуба ↗</a>
            </div>
          )}
          {roles && <h2>Полный доступ к сайту</h2>}
          <div className="admin-row">
            {search}
            {!roles && site(me, 'profiles') && (
              <Editor kind="players" clubs={d.clubs} />
            )}
          </div>
          <div className="admin-list">
            {!rows.length && <p>Пользователи не найдены</p>}
            {rows.map((p) => {
              const a = p.account
              const role = me.grants.find(
                (g) => g.scope === 'site' && g.playerId === p.id,
              )?.label
              return (
                <div key={p.id} className="admin-row">
                  <div>
                    <a href={'/admin/players/' + p.alias}>{label(p.id)}</a>
                    <small>{a?.email ?? 'Без аккаунта'}</small>
                  </div>
                  {a && (
                    <span className={a.blocked ? 'admin-danger' : ''}>
                      {a.blocked
                        ? 'Заблокирован'
                        : a.admin
                          ? 'Полный доступ'
                          : role || 'Игрок'}
                    </span>
                  )}
                  {a &&
                    p.id !== me.id &&
                    (roles || (site(me, 'users') && (!a.admin || me.admin))) &&
                    (roles ? (
                      <button
                        className="dir-edit"
                        disabled={a.blocked}
                        onClick={() =>
                          run(
                            {
                              action: a.admin ? 'demote' : 'promote',
                              target: p.id,
                            },
                            (a.admin
                              ? 'Снять полные права у '
                              : 'Дать полный доступ к сайту пользователю ') +
                              label(p.id) +
                              '?' +
                              (role && !a.admin
                                ? ' Роль «' + role + '» будет заменена.'
                                : ''),
                          )
                        }
                      >
                        {a.admin ? 'Снять права' : 'Дать полные права'}
                      </button>
                    ) : (
                      <button
                        className="dir-edit"
                        onClick={() =>
                          run(
                            {
                              action: a.blocked ? 'unblock' : 'block',
                              target: p.id,
                            },
                            (a.blocked
                              ? 'Разблокировать '
                              : 'Заблокировать и завершить сеансы ') +
                              label(p.id) +
                              '?',
                          )
                        }
                      >
                        {a.blocked ? 'Разблокировать' : 'Заблокировать'}
                      </button>
                    ))}
                  <a
                    href={'/admin/players/' + p.alias}
                    aria-label={'Открыть ' + p.alias}
                  >
                    <ChevronRight size={19} />
                  </a>
                </div>
              )
            })}
          </div>
        </>
      )
    }
    if (section === 'players') {
      const person = people.find((p) => p.alias === detail?.toLowerCase())
      const a = person?.account
      return (
        <>
          {children}
          {a && me.admin && !location.pathname.endsWith('/settings') && (
            <form
              className="dir-form app-panel"
              onSubmit={(ev) => {
                ev.preventDefault()
                const email = String(
                  new FormData(ev.currentTarget).get('email'),
                ).trim()
                if (email !== a.email)
                  run(
                    { action: 'email', target: a.id, value: email },
                    'Сменить адрес для входа на ' + email + '?',
                  )
              }}
            >
              <label>
                Почта для входа
                <input
                  type="email"
                  name="email"
                  required
                  defaultValue={a.email}
                />
              </label>
              <button className="dir-edit">Сохранить почту</button>
            </form>
          )}
        </>
      )
    }
    if (section === 'games') {
      const rows = games.filter((g) =>
        matched(
          'Игра ' + g.number,
          g.eventName || d.events.find((e) => e.id === g.eventId)?.name || '',
          ...g.players.map((p) => p.name + ' @' + p.alias),
        ),
      )
      return (
        <>
          {search}
          <div className="admin-list">
            {!rows.length && <p>Игры не найдены</p>}
            {rows.map((g) => {
              const title =
                'Игра ' +
                g.number +
                ' ' +
                (g.eventName ||
                  d.events.find((e) => e.id === g.eventId)?.name ||
                  'Архив')
              const command = { target: g.id, revision: g.revision }
              const editable =
                site(me, 'games') &&
                !g.archived &&
                !g.excluded &&
                !d.events.find((e) => e.id === g.eventId)?.closed
              return (
                <div className="admin-row" key={g.id}>
                  <div>
                    <b>{title}</b>
                    <small>
                      {g.round
                        ? 'Тур ' + g.round + ' Стол ' + g.table + ' '
                        : ''}
                      {g.excluded ? 'Вне зачёта' : 'В зачёте'}
                      {g.archived ? ' В архиве' : ''}
                    </small>
                  </div>
                  {editable && (
                    <select
                      aria-label={'Результат ' + title}
                      value={g.outcome || ''}
                      onChange={(ev) =>
                        run(
                          {
                            ...command,
                            action: 'result',
                            value: ev.target.value,
                          },
                          ev.target.value
                            ? 'Изменить результат «' +
                                title +
                                '» на «' +
                                ev.target.selectedOptions[0].text +
                                '»?'
                            : 'Возобновить «' + title + '»?',
                        )
                      }
                    >
                      <option value="" disabled={!!g.outcome}>
                        {g.outcome ? 'Отменить завершение' : 'В процессе'}
                      </option>
                      <option value="civilian">Победа мирных</option>
                      <option value="mafia">Победа мафии</option>
                      <option value="draw">Ничья</option>
                    </select>
                  )}
                  {g.outcome && <a href={'/games/' + g.id}>Протокол ↗</a>}
                  {me.admin && editable && g.canEdit && (
                    <a href={judgePath(g.id)}>Пульт ↗</a>
                  )}
                  {site(me, 'annul') && g.canAnnul && <Annul game={g} />}
                  {editable && !g.outcome && !g.round && (
                    <button
                      className="dir-edit danger"
                      aria-label={'В корзину ' + title}
                      onClick={() =>
                        run(
                          { ...command, action: 'trashGame' },
                          'Переместить «' + title + '» в корзину?',
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )
    }
    return children
  }
  return (
    <div className="admin-layout">
      <aside>
        <Brand />
        <strong>
          <ShieldCheck size={17} /> Администратор
        </strong>
        <nav aria-label="Админ-панель">
          {visibleSections.map(([key, title, Icon]) => (
            <a
              key={key}
              href={key ? '/admin/' + key : '/admin'}
              aria-current={key === section ? 'page' : undefined}
            >
              <Icon size={18} />
              {title}
            </a>
          ))}
        </nav>
        <a href="/">
          <ArrowLeft size={17} />
          Вернуться на сайт
        </a>
      </aside>
      <main className="dir-content">
        <header>
          <h1>{current?.[1] ?? 'Админ-панель'}</h1>
          <a href={'/players/' + me.alias}>@{me.alias}</a>
        </header>
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        {mutation.isSuccess && <p role="status">Изменения сохранены</p>}
        <fieldset disabled={mutation.isPending}>{content()}</fieldset>
      </main>
    </div>
  )
}
