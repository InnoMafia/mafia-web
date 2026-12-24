import { AdminPanel } from '../admin/admin'
import { adminPrefix, inAdmin, canManageEvent } from '../access/management'
import { DeleteEntry } from './delete-entry'
import {
  Avatar,
  Membership,
  useAccount,
  useManagement,
} from '../access/account'
import { Team, Applications } from '../access/team'
import { useState, type ReactNode } from 'react'
import {
  Building2,
  ChevronRight,
  ChartColumn,
  Trophy,
  Search,
  Gamepad2,
} from 'lucide-react'
import { AppNav } from '@/components/app-nav'
import { CreateGameButton } from '../games/create-game-button'
import type { GameSummary } from '../games/game-api'
import { EventGames, GamePreview } from '../games/home-page'
import { outcomeLabels, roleLabels } from '../judge/game-state'
import {
  eventLink,
  fmt,
  matchPlayer,
  methods,
  titles,
  useDirectory,
  useGames,
  type Directory,
  type Section,
  type Competition,
  type Profile,
  type Club,
} from './api'
import { Editor } from './editor'
import { TournamentPage } from './tournament'
import './directory.css'

const segments = window.location.pathname
  .replace(/\/+$/, '')
  .split('/')
  .slice(1)
if (inAdmin) segments.shift()
const [section, key, routeTab] = segments
const formerTournamentTab =
  section === 'tournaments' && (routeTab === 'seating' || routeTab === 'stats')
if (formerTournamentTab)
  window.history.replaceState(
    null,
    '',
    location.pathname.replace(
      /(seating|stats)\/?$/,
      routeTab === 'seating' ? 'games' : 'results',
    ) +
      location.search +
      location.hash,
  )
const tab = formerTournamentTab
  ? routeTab === 'seating'
    ? 'games'
    : 'results'
  : routeTab || (location.hash === '#team' ? 'team' : undefined)

function reviewTabs(
  entries: ReturnType<typeof useAccount>['entries'],
  id: string,
) {
  const count = entries.filter(
    (e) => e.target === id && e.status === 'pending',
  ).length
  return {
    team: 'Админка',
    applications: 'Заявки на вступление' + (count ? ' · ' + count : ''),
  }
}
type Games = GameSummary[]
type Data = { d: Directory; games: Games }
function Missing() {
  return (
    <div className="dir-empty">
      <h2>Страница не найдена</h2>
      <a href="/">На главную</a>
    </div>
  )
}
function Tabs({
  base,
  items,
}: {
  base: string
  items: Record<string, string>
}) {
  return (
    <nav
      className={items.team ? 'dir-tabs staff-tabs' : 'dir-tabs'}
      aria-label="Разделы страницы"
    >
      {Object.entries(items).map(([id, label]) => (
        <a
          aria-current={(tab || '') === id ? 'page' : undefined}
          href={base + (id ? '/' + id : '')}
          key={id}
        >
          {label}
        </a>
      ))}
    </nav>
  )
}
function Hero({
  title,
  icon,
  info,
  action,
}: {
  title: string
  icon: ReactNode
  info?: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="dir-hero">
      <span className="dir-icon">{icon}</span>
      <div>
        <h1>{title}</h1>
        {info && <div className="dir-meta">{info}</div>}
      </div>
      {action}
    </section>
  )
}
function isMember(p: Profile, club: Club) {
  return p.clubId === club.id || p.id === club.ownerId
}
function ClubLink({ club }: { club?: Club }) {
  return club ? <a href={'/clubs/' + club.alias}>{club.name}</a> : null
}
function PlayerLink({ player }: { player?: Profile }) {
  return player ? (
    <a href={'/players/' + player.alias}>
      {player.name} <small>@{player.alias}</small>
    </a>
  ) : null
}

function Catalog({
  kind,
  d,
  games,
  club,
  player,
}: { kind: Section; club?: Club; player?: Profile } & Data) {
  const [query, setQuery] = useState('')
  const q = query.toLowerCase().trim()
  const account = useAccount()
  const clubAdmins = new Set(
    account.entries
      .filter(
        (e) =>
          e.scope === 'club' && e.target === club?.id && e.role === 'judge',
      )
      .map((e) => e.playerId),
  )
  const events = d.events.filter(
    (e) =>
      e.kind === kind &&
      (!inAdmin || canManageEvent(account, e.id)) &&
      (!club || e.clubId === club.id) &&
      (!player ||
        e.roster.includes(player.id) ||
        games.some(
          (g) =>
            g.eventId === e.id &&
            g.players.some((p) => p.playerId === player.id),
        )),
  )
  const rows =
    kind === 'players'
      ? d.players
          .filter((p) => (!club || isMember(p, club)) && matchPlayer(p, q))
          .map((p) => ({
            href: '/players/' + p.alias,
            title: p.name,
            extra:
              '@' +
              p.alias +
              (club?.ownerId === p.id
                ? ' · Руководитель'
                : clubAdmins.has(p.id)
                  ? ' · Админ клуба'
                  : ''),
            icon: (
              <Avatar
                scope="player"
                id={p.id}
                fallback={p.name.match(/^./u)?.[0].toUpperCase()}
              />
            ),
            info:
              [d.clubs.find((c) => c.id === p.clubId)?.name, p.city]
                .filter(Boolean)
                .join(' · ') || 'Без клуба',
            count: 'Игр ' + p.stats.games,
          }))
      : kind === 'clubs'
        ? d.clubs
            .filter(
              (c) =>
                (!inAdmin || account.clubs[c.id]) &&
                (c.name + ' @' + c.alias + ' ' + c.city)
                  .toLowerCase()
                  .includes(q),
            )
            .map((c) => ({
              href: '/clubs/' + c.alias,
              title: c.name,
              extra: '@' + c.alias,
              icon: <Avatar scope="club" id={c.id} fallback={<Building2 />} />,
              info: c.city || 'Клуб',
              count:
                'Игроков ' + d.players.filter((p) => isMember(p, c)).length,
            }))
        : events
            .filter((e) => e.name.toLowerCase().includes(q))
            .map((e) => ({
              href: eventLink(e),
              title: e.name,
              extra: d.clubs.find((c) => c.id === e.clubId)?.name,
              icon: (
                <Avatar
                  scope={kind === 'ratings' ? 'rating' : 'tournament'}
                  id={e.id}
                  fallback={kind === 'ratings' ? <ChartColumn /> : <Trophy />}
                />
              ),
              info:
                kind === 'ratings' ? methods[e.method] : 'Туров ' + e.rounds,
              count: 'Игр ' + games.filter((g) => g.eventId === e.id).length,
            }))
  return (
    <section>
      <div className="dir-line dir-toolbar">
        <h2>
          {titles[kind]} <small>{rows.length}</small>
        </h2>
        <label className="games-search">
          <Search size={16} />
          <input
            aria-label="Поиск"
            type="search"
            placeholder={
              kind === 'players' ? 'Ник или @alias' : 'Поиск по названию'
            }
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
          />
        </label>
        {!player && <Editor kind={kind} clubs={d.clubs} clubId={club?.id} />}
      </div>
      <div className="dir-grid">
        {rows.map((row) => (
          <a
            key={row.href}
            href={adminPrefix + row.href}
            className="dir-card app-panel"
          >
            <div className="dir-line">
              <span className="dir-icon">{row.icon}</span>
              <div>
                <h3>{row.title}</h3>
                <small>{row.extra}</small>
              </div>
              <ChevronRight size={17} />
            </div>
            <div className="dir-line">
              <span>{row.info}</span>
              <span>{row.count}</span>
            </div>
          </a>
        ))}
      </div>
      {!rows.length && (
        <p className="dir-empty">
          {q ? 'Ничего не найдено' : 'Здесь пока нет записей'}
        </p>
      )}
    </section>
  )
}

function GamesList({ games, d }: { games: Games; d: Directory }) {
  return (
    <div className="dir-list">
      {games.length === 0 && <p className="dir-empty">Игр пока нет</p>}
      {games.map((g) => {
        const e = d.events.find((e) => e.id === g.eventId)
        return (
          <a className="dir-line" key={g.id} href={'/games/' + g.id}>
            <Gamepad2 size={18} />
            <b>Игра {g.number}</b>
            <span>
              {e?.name}
              {g.round ? ' · Тур ' + g.round + ' · Стол ' + g.table : ''}
            </span>
            <small>{g.outcome ? outcomeLabels[g.outcome] : 'В процессе'}</small>
            <ChevronRight size={16} />
          </a>
        )
      })}
    </div>
  )
}
function PlayerPage({ p, d, games }: { p: Profile } & Data) {
  const history = games.filter((g) =>
    g.players.some((result) => result.playerId === p.id),
  )
  const clubs = d.clubs.filter((c) => isMember(p, c))
  const entries = {
    '': 'Обзор',
    stats: 'Статистика',

    ratings: 'Рейтинги',
    tournaments: 'Турниры',
  }
  if (tab && tab !== 'games' && !Object.hasOwn(entries, tab)) return <Missing />
  return (
    <>
      <Hero
        title={p.name}
        icon={
          <Avatar
            scope="player"
            id={p.id}
            fallback={p.name.match(/^./u)?.[0].toUpperCase()}
          />
        }
        info={
          <>
            <span>@{p.alias}</span>
            {clubs.map((c) => (
              <ClubLink key={c.id} club={c} />
            ))}
            {p.city}
          </>
        }
        action={<Editor kind="players" clubs={d.clubs} record={p} />}
      />
      {inAdmin ? (
        <PlayerLink player={p} />
      ) : (
        <>
          <Tabs base={'/players/' + p.alias} items={entries} />
          {tab === 'ratings' || tab === 'tournaments' ? (
            <Catalog d={d} games={games} kind={tab} player={p} />
          ) : (
            <>
              <div className="dir-stats">
                {[
                  ['Игр', p.stats.games],
                  ['Побед', p.stats.wins],
                  ['Доля побед', fmt(p.stats.rate * 100) + '%'],
                  ['Баллы', fmt(p.stats.points)],
                  ['В среднем', fmt(p.stats.average)],
                ].map(([label, v]) => (
                  <div key={label} className="app-panel">
                    <small>{label}</small>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <h2>
                {tab === 'stats' ? 'Результаты по играм' : 'История партий'}
              </h2>
              {tab === 'stats' ? (
                <div className="dir-list">
                  {history.length === 0 && (
                    <p className="dir-empty">Пока нет завершённых игр</p>
                  )}
                  {history.map((g) => {
                    const r = g.players.find(
                      (result) => result.playerId === p.id,
                    )!
                    return (
                      <a
                        className="dir-line"
                        href={'/games/' + g.id}
                        key={g.id}
                      >
                        <b>Игра {g.number}</b>
                        <span>
                          №{r.place} · {roleLabels[r.role]}
                        </span>
                        <span>
                          {r.details?.victory
                            ? 'Победа'
                            : g.outcome === 'draw'
                              ? 'Ничья'
                              : 'Поражение'}
                        </span>
                        <b>{fmt(r.totalPoints)}</b>
                      </a>
                    )
                  })}
                </div>
              ) : (
                <GamesList d={d} games={history} />
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
function ClubPage({ club, d, games }: { club: Club } & Data) {
  const u = useManagement()
  const owned = d.events.filter((e) => e.clubId === club.id)
  const base = '/clubs/' + club.alias
  const reviewer = u.clubs[club.id] || u.clubJudge[club.id]
  const items = {
    '': 'Общая информация',
    players: 'Игроки',
    tournaments: 'Турниры',
    ratings: 'Рейтинги',
    ...(reviewer ? reviewTabs(u.entries, club.id) : {}),
  }
  if (tab && !Object.hasOwn(items, tab)) return <Missing />
  return (
    <>
      <Hero
        title={club.name}
        icon={<Avatar scope="club" id={club.id} fallback={<Building2 />} />}
        info={
          <>
            <span>@{club.alias}</span>
            {club.city}
          </>
        }
        action={
          u.clubs[club.id] && (
            <div className="account-actions">
              <Editor kind="clubs" clubs={d.clubs} record={club} />
              <DeleteEntry entry={club} />
            </div>
          )
        }
      />
      {!tab && !inAdmin && <Membership target={club.id} d={d} />}
      <Tabs base={adminPrefix + base} items={items} />
      {tab === 'team' ? (
        <Team scope="club" target={club.id} d={d} />
      ) : tab === 'applications' ? (
        <Applications target={club.id} d={d} />
      ) : inAdmin && !tab ? (
        <div className="account-actions">
          <Editor kind="ratings" clubs={d.clubs} clubId={club.id} />
          <Editor kind="tournaments" clubs={d.clubs} clubId={club.id} />
          <a href={base}>Открыть клуб ↗</a>
        </div>
      ) : (
        <>
          {tab === 'players' || tab === 'ratings' || tab === 'tournaments' ? (
            <Catalog d={d} games={games} club={club} kind={tab} />
          ) : (
            <>
              {club.description && (
                <p className="mb-6 whitespace-pre-wrap">{club.description}</p>
              )}
              <h2>Игры клуба</h2>
              <GamesList
                d={d}
                games={games.filter((g) =>
                  owned.some((e) => e.id === g.eventId),
                )}
              />
            </>
          )}
        </>
      )}
    </>
  )
}
function CompetitionPage({ e, d, games }: { e: Competition } & Data) {
  const u = useManagement()
  const manager = u.manage[e.id] || u.organizer[e.id]
  const current = games.filter((g) => g.eventId === e.id)
  if (e.kind === 'tournaments')
    return (
      <TournamentPage
        e={e}
        d={d}
        games={current}
        tab={tab || ''}
        Hero={Hero}
        Tabs={Tabs}
      />
    )
  const items = {
    '': 'Итоговая таблица',
    games: 'Игры',
    ...(manager || u.judge[e.id] ? { team: 'Админка' } : {}),
  }
  if (tab && tab !== 'games' && !Object.hasOwn(items, tab)) return <Missing />
  if (inAdmin && !canManageEvent(u, e.id)) return <Missing />
  return (
    <>
      <Hero
        title={e.name}
        icon={<Avatar scope="rating" id={e.id} fallback={<ChartColumn />} />}
        info={
          <>
            <ClubLink club={d.clubs.find((c) => c.id === e.clubId)} />
            <span>{methods[e.method]}</span>
            {e.minimum > 0 && <span>Минимум игр · {e.minimum}</span>}
          </>
        }
        action={
          (manager || u.judge[e.id]) && (
            <div className="account-actions">
              {manager && <Editor kind={e.kind} clubs={d.clubs} record={e} />}
              {u.judge[e.id] && (
                <CreateGameButton
                  eventId={e.id}
                  label="Создать игру"
                  className="app-primary"
                />
              )}
              {u.manage[e.id] && <DeleteEntry entry={e} />}
            </div>
          )
        }
      />
      <Tabs base={adminPrefix + eventLink(e)} items={items} />
      {tab === 'team' ? (
        <Team scope="rating" target={e.id} d={d} />
      ) : tab === 'games' ? (
        <EventGames games={current} />
      ) : (
        <>
          <div className="dir-table">
            <table>
              <thead>
                <tr>
                  {[
                    '#',
                    'Игрок',
                    'Игры',
                    'Победы',
                    'Доля побед',
                    'Баллы',
                    'Среднее',
                    'Итог',
                  ].map((item) => (
                    <th key={item}>{item}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {e.standings.map((row) => (
                  <tr key={row.playerId}>
                    <td>{row.rank}</td>
                    <td>
                      <PlayerLink
                        player={d.players.find((p) => p.id === row.playerId)}
                      />
                    </td>
                    <td>{row.games}</td>
                    <td>{row.wins}</td>
                    <td>{fmt(row.rate * 100)}%</td>
                    <td>{fmt(row.points)}</td>
                    <td>{fmt(row.average)}</td>
                    <td>
                      <b>{fmt(row.score)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!e.standings.length && (
              <p className="dir-empty">
                В зачёт попадают игроки с профилем после завершения игр.
              </p>
            )}
          </div>
        </>
      )}
    </>
  )
}
function View({ d, games }: Data) {
  const user = useManagement()
  if (segments.length > 3) return <Missing />
  if (section === 'games') {
    const game = games.find((g) => g.id === key)
    if (!game || tab) return <Missing />
    const e = d.events.find((e) => e.id === game.eventId)
    return (
      <>
        <Hero
          action={
            (user.judge[game.eventId] ||
              user.referee[game.eventId] === game.table) && (
              <a className="app-primary" href={'/judge/' + game.id}>
                Судить
              </a>
            )
          }
          title={'Игра ' + game.number}
          icon={<Gamepad2 />}
          info={
            <>
              {e && <a href={eventLink(e) + '/games'}>{e.name}</a>}
              {game.round > 0 && (
                <span>
                  Тур {game.round} · Стол {game.table}
                </span>
              )}
              {game.outcome ? outcomeLabels[game.outcome] : 'В процессе'}
            </>
          }
        />
        {game.outcome && (
          <div className="app-panel mx-auto mt-6 max-w-2xl p-5">
            <GamePreview players={game.players} />
          </div>
        )}
      </>
    )
  }
  if (
    section !== 'clubs' &&
    section !== 'players' &&
    section !== 'ratings' &&
    section !== 'tournaments'
  )
    return <Missing />
  if (!key)
    return tab ? <Missing /> : <Catalog kind={section} d={d} games={games} />
  if (section === 'players') {
    const p = d.players.find((p) => p.alias === key.toLowerCase())
    return p ? <PlayerPage p={p} d={d} games={games} /> : <Missing />
  }
  if (section === 'clubs') {
    const c = d.clubs.find((c) => c.alias === key.toLowerCase())
    return c && (!inAdmin || user.clubs[c.id]) ? (
      <ClubPage club={c} d={d} games={games} />
    ) : (
      <Missing />
    )
  }
  const event = d.events.find((e) => e.id === key && e.kind === section)
  return event ? <CompetitionPage e={event} d={d} games={games} /> : <Missing />
}
export default function DirectoryPage() {
  const directory = useDirectory()
  const games = useGames()
  if (inAdmin && directory.data && games.data)
    return (
      <AdminPanel
        d={directory.data}
        games={games.data}
        section={section}
        detail={key}
      >
        <View d={directory.data} games={games.data} />
      </AdminPanel>
    )
  return (
    <main className="app-shell directory" data-section={section}>
      <AppNav />
      <div className="dir-content">
        {directory.isError || games.isError ? (
          <p role="alert">
            Не удалось загрузить данные.{' '}
            <a href={window.location.pathname}>Повторить</a>
          </p>
        ) : directory.data && games.data ? (
          <View d={directory.data} games={games.data} />
        ) : (
          <p role="status">Загрузка…</p>
        )}
      </div>
    </main>
  )
}
