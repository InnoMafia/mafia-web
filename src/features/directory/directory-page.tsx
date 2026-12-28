import { PageHeader, EventHeader } from './page-header'
import { Controls, hasSection } from './controls'
import { ClubHeader, ClubOverview } from './club-overview'
import { PlayerOverview } from './player-overview'
import { PlayerEventsPage } from './player-sections'
import { AllPlayerGames } from './player-history'
import { playerResults } from '../games/player-results'
import './overview.css'
import { Panel, Person } from './cards'
import { AdminPanel } from '../admin/admin'
import { ClubLog } from '../access/rights'
import { Studio } from '../access/studio'
import { Annul } from '../games/annul'
import {
  adminPrefix,
  inAdmin,
  canManageEvent,
  clubRight,
  eventRight,
  gameControl,
  site,
} from '../access/management'
import './entity.css'
import {
  Avatar,
  Membership,
  useAccount,
  useAccountQuery,
  useManagement,
} from '../access/account'
import { Team, Applications } from '../access/team'
import { useState, type ReactNode } from 'react'
import { ChevronRight, Columns2, Columns3, Gamepad2 } from 'lucide-react'
import { InfoHint } from '@/components/info-hint'
import { AppNav } from '@/components/app-nav'
import { CreateGameButton } from '../games/create-game-button'
import type { GameSummary } from '../games/game-api'
import { EventGames, GamePreview } from '../games/home-page'
import { outcomeLabels } from '../judge/game-state'
import {
  eventLink,
  isMember,
  personalClub,
  fmt,
  tieBreakRules,
  useDirectory,
  useGames,
  type Directory,
  type Competition,
  type Profile,
  type Club,
} from './api'
import { Editor } from './editor'
import { TournamentPage } from './tournament'
import './directory.css'
import { Catalog, ClubTile } from './catalog'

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
function GameHeader({
  game,
  event,
  action,
}: {
  game: GameSummary
  event?: Competition
  action?: ReactNode
}) {
  const title = 'Игра ' + game.number
  return (
    <section
      className="section-banner dir-hero"
      data-art="games"
      data-outcome={game.outcome}
    >
      <span className="dir-icon">
        <Gamepad2 aria-hidden />
      </span>
      <div>
        <h1>{game.outcome ? outcomeLabels[game.outcome] : title}</h1>
        <div className="dir-meta">
          <strong>{game.outcome ? title : 'В процессе'}</strong>
          {game.archived && (
            <span>
              {[game.eventName, game.clubName, 'В архиве']
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
          {game.excluded && <span>Вне зачёта</span>}
          {event && <a href={eventLink(event) + '/games'}>{event.name}</a>}
          {game.round > 0 && (
            <span>
              Тур {game.round} · Стол {game.table}
            </span>
          )}
        </div>
      </div>
      {action}
    </section>
  )
}
function PlayerLink({ player }: { player?: Profile }) {
  return player ? (
    <a href={'/players/' + player.alias}>
      {player.name} <small>@{player.alias}</small>
    </a>
  ) : null
}

function GamesList({ games, d }: { games: Games; d: Directory }) {
  return (
    <div className="dir-list">
      {games.map((g) => {
        const e = d.events.find((e) => e.id === g.eventId)
        return (
          <a className="dir-line" key={g.id} href={'/games/' + g.id}>
            <Gamepad2 size={18} />
            <b>Игра {g.number}</b>
            <span>
              {e?.name || g.eventName}
              {g.archived ? ' · В архиве' : ''}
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
  const account = useAccount()
  const settings =
    tab === 'settings' ||
    (!tab && new URLSearchParams(location.search).has('settings'))
  const canEdit = inAdmin ? site(account, 'profiles') : account.id === p.id
  if (settings)
    return canEdit ? (
      <Editor kind="players" clubs={d.clubs} record={p} />
    ) : (
      <Missing />
    )
  const club = personalClub(d, p)
  if (tab && !['stats', 'ratings', 'tournaments', 'games'].includes(tab))
    return <Missing />
  const completed = games.filter(
    (g) => g.outcome && g.players.some((result) => result.playerId === p.id),
  )
  const excluded = completed.filter((g) => g.excluded)

  return (
    <>
      <PageHeader
        art="don"
        title={p.name}
        icon={
          <span className="dir-icon">
            <Avatar
              scope="player"
              id={p.id}
              fallback={Array.from(p.name)[0]?.toUpperCase()}
            />
          </span>
        }
        info={
          <>
            <span className="club-alias">@{p.alias}</span>
            {p.city && <span>{p.city}</span>}
          </>
        }
        action={
          inAdmin &&
          canEdit && (
            <a
              className="dir-edit"
              href={adminPrefix + '/players/' + p.alias + '/settings'}
            >
              Настройки
            </a>
          )
        }
        aside={
          club && (
            <div
              className="profile-clubs"
              aria-label="Клуб игрока"
              role="group"
            >
              <ClubTile
                club={club}
                count={
                  d.players.filter((member) => isMember(member, club)).length
                }
              />
            </div>
          )
        }
      />
      {inAdmin ? (
        <PlayerLink player={p} />
      ) : (
        <>
          {tab === 'ratings' || tab === 'tournaments' ? (
            <PlayerEventsPage d={d} games={completed} kind={tab} p={p} />
          ) : tab === 'games' ? (
            <div className="deck-stack">
              <AllPlayerGames
                p={p}
                d={d}
                results={playerResults(completed, p.id, 0)}
              />
              {!!excluded.length && (
                <Panel title="Вне зачёта" icon={Gamepad2}>
                  <GamesList d={d} games={excluded} />
                </Panel>
              )}
            </div>
          ) : (
            <PlayerOverview
              d={d}
              games={completed}
              p={p}
              hasGames={completed.length > 0}
            />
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
  const members = d.players.filter((p) => isMember(p, club))
  const can = (key: string) => clubRight(u, club.id, key)
  const actions = {
    applications: can('review'),
    team: can('staff'),
    log: can('log'),
    settings: can('settings'),
  }
  if (!hasSection('clubs', tab, actions)) return <Missing />
  if (tab === 'settings')
    return <Editor kind="clubs" clubs={d.clubs} record={club} />
  const count = u.entries.filter(
    (e) => e.scope === 'club' && e.target === club.id && e.status === 'pending',
  ).length
  const bar = (
    <Controls
      kind="clubs"
      base={base}
      active={tab}
      actions={actions}
      count={count}
    >
      {!inAdmin && <Membership target={club.id} d={d} />}
    </Controls>
  )
  if (!tab && !inAdmin) {
    const ids = new Set(owned.map((e) => e.id))
    const clubGames = games.filter((g) => ids.has(g.eventId))
    return (
      <>
        <ClubOverview club={club} members={members} owned={owned} games={games}>
          {bar}
        </ClubOverview>
        {clubGames.length > 0 && (
          <Panel title="Игры клуба" icon={Gamepad2}>
            <GamesList d={d} games={clubGames} />
          </Panel>
        )}
      </>
    )
  }
  return (
    <>
      <ClubHeader club={club} count={members.length} />
      {bar}
      {tab === 'log' ? (
        <ClubLog target={club.id} d={d} />
      ) : tab === 'team' ? (
        <Team scope="club" target={club.id} d={d} />
      ) : tab === 'applications' ? (
        <Applications target={club.id} d={d} />
      ) : inAdmin && !tab ? (
        <div className="account-actions">
          <Editor kind="ratings" clubs={d.clubs} clubId={club.id} />
          <Editor kind="tournaments" clubs={d.clubs} clubId={club.id} />
          <a href={base}>Открыть клуб ↗</a>
        </div>
      ) : tab === 'players' || tab === 'tournaments' || tab === 'ratings' ? (
        <Catalog d={d} games={games} club={club} kind={tab} />
      ) : (
        <Missing />
      )}
    </>
  )
}
function CompetitionPage({ e, d, games }: { e: Competition } & Data) {
  const [detail, setDetail] = useState(false)
  const u = useManagement()
  const can = (key: string) => eventRight(u, e.id, key)
  const current = games.filter((g) => g.eventId === e.id)
  if (e.kind === 'tournaments')
    return <TournamentPage e={e} d={d} games={current} tab={tab || ''} />
  const actions = {
    team: can('staff'),
    operator: can('broadcast'),
    settings: (!e.closed && can('settings')) || can('delete') || can('finish'),
  }
  const ciPoints = new Map<string, number>()
  if (detail && e.ciEnabled) {
    for (const game of current) {
      if (!game.outcome || game.excluded) continue
      for (const p of game.players) {
        if (p.details?.ci)
          ciPoints.set(
            p.playerId,
            (ciPoints.get(p.playerId) ?? 0) + p.details.ci,
          )
      }
    }
  }
  if (!hasSection('ratings', tab, actions)) return <Missing />
  if (tab === 'settings')
    return <Editor kind="ratings" clubs={d.clubs} record={e} />
  if (inAdmin && !canManageEvent(u, e.id)) return <Missing />
  return (
    <>
      <EventHeader event={e} d={d}>
        {e.closed && <span>Рейтинг завершён</span>}
      </EventHeader>
      <Controls
        kind="ratings"
        base={eventLink(e)}
        active={tab}
        actions={actions}
      >
        {!tab && e.standings.length > 0 && (
          <button
            type="button"
            className="deck-toggle"
            aria-pressed={detail}
            onClick={() => setDetail(!detail)}
          >
            {detail ? (
              <Columns2 size={18} aria-hidden />
            ) : (
              <Columns3 size={18} aria-hidden />
            )}
            {detail ? 'Кратко' : 'Подробнее'}
          </button>
        )}
        {!e.closed && can('play') && (
          <CreateGameButton
            eventId={e.id}
            label="Создать игру"
            className="app-primary"
          />
        )}
      </Controls>
      {tab === 'team' ? (
        <Team scope="rating" target={e.id} d={d} />
      ) : tab === 'operator' ? (
        <Studio event={e} games={current} />
      ) : tab === 'games' ? (
        <EventGames games={current} closed={e.closed} />
      ) : (
        <section className="app-panel deck-panel">
          {e.standings.length === 0 ? (
            <p className="dir-empty">Пока нет результатов</p>
          ) : (
            <div className="dir-table">
              <table aria-label="Итоговая таблица">
                <thead>
                  <tr>
                    <th>№</th>
                    <th>Игрок</th>
                    <th>Игры</th>
                    <th>
                      Итог
                      <InfoHint label="Как распределяются места">
                        {tieBreakRules}
                      </InfoHint>
                    </th>
                    {detail && (
                      <>
                        <th>Победы</th>
                        <th>Доля побед</th>
                        {e.ciEnabled && <th>Ci</th>}
                        <th>Баллы</th>
                        <th>Среднее</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {e.standings.map((row) => {
                    const player = d.players.find((p) => p.id === row.playerId)
                    return (
                      <tr key={row.playerId} data-self={row.playerId === u.id}>
                        <td>{String(row.rank).padStart(2, '0')}</td>
                        <td>{player ? <Person p={player} /> : '—'}</td>
                        <td>{row.games}</td>
                        <td>
                          <b>{fmt(row.score)}</b>
                        </td>
                        {detail && (
                          <>
                            <td>{row.wins}</td>
                            <td>{fmt(row.rate * 100)}%</td>
                            {e.ciEnabled && (
                              <td>{fmt(ciPoints.get(row.playerId) ?? 0)}</td>
                            )}
                            <td>{fmt(row.points)}</td>
                            <td>{fmt(row.average)}</td>
                          </>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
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
        <GameHeader
          game={game}
          event={e}
          action={
            !game.archived &&
            !e?.closed &&
            gameControl(user, game.eventId, game.canEdit, game.table) && (
              <a className="app-primary" href={'/judge/' + game.id}>
                Судить
              </a>
            )
          }
        />
        {game.canAnnul && eventRight(user, game.eventId, 'annul') && (
          <div className="account-actions">
            <Annul game={game} />
          </div>
        )}
        {game.outcome && (
          <div className="app-panel mx-auto mt-6 max-w-2xl p-5">
            <GamePreview players={game.players} ciEnabled={game.ciEnabled} />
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
  const account = useAccountQuery()
  // These pages use directory data only. Avoid loading the entire game history.
  const needsHistory =
    inAdmin ||
    !(
      (!key && (section === 'players' || section === 'clubs')) ||
      (section === 'clubs' &&
        ['players', 'applications', 'team', 'log', 'settings'].includes(
          tab ?? '',
        )) ||
      (section === 'players' && tab === 'settings')
    )
  const history = useGames(needsHistory)
  const games = needsHistory ? history.data : []
  if (account.isPending && key)
    return (
      <main className="app-shell">
        <AppNav />
        <p className="dir-empty">Загрузка…</p>
      </main>
    )
  if (inAdmin && directory.data && games)
    return (
      <AdminPanel
        d={directory.data}
        games={games}
        section={section}
        detail={key}
      >
        <View d={directory.data} games={games} />
      </AdminPanel>
    )
  return (
    <main className="app-shell directory" data-section={section}>
      <AppNav />
      <div className="dir-content">
        {directory.isError ||
        (needsHistory && history.isError) ||
        (account.isError && !account.data) ? (
          <p role="alert">
            Не удалось загрузить данные.{' '}
            <a href={window.location.pathname}>Повторить</a>
          </p>
        ) : directory.data && games ? (
          <View d={directory.data} games={games} />
        ) : (
          <p role="status">Загрузка…</p>
        )}
      </div>
    </main>
  )
}
