import { ClubTreasury } from './club-treasury'
import { EloHint, EloExclusion } from './elo'
import { PlayerProfileCard } from './player-card'
import { EventHeader } from './page-header'
import { Controls, hasSection } from './controls'
import { ClubHeader, ClubOverview } from './club-overview'
import { PlayerOverview } from './player-overview'
import { PlayerEventsPage } from './player-sections'
import { AllPlayerGames } from './player-history'
import { playerResults } from '../games/player-results'
import './overview.css'
import { Panel } from './cards'
import { AdminPanel } from '../admin/admin'
import { ClubLog } from '../access/rights'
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
  Membership,
  useAccount,
  useAccountQuery,
  useManagement,
} from '../access/account'
import { Team, Applications } from '../access/team'
import { ChevronRight, Gamepad2 } from '@/components/icons'
import { CompetitionStandings } from './rating-standings'
import { AppNav } from '@/components/app-nav'
import { CreateGameButton } from '../games/create-game-button'
import type { GameSummary } from '../games/game-api'
import { EventGames, GameHeader, GamePreview } from '../games/home-page'
import { outcomeLabels } from '../judge/game-state'
import {
  eventLink,
  isMember,
  personalClub,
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
              {g.archived ? ' В архиве' : ''}
              {g.round ? ' Тур ' + g.round + ' Стол ' + g.table : ''}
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
      <section className="profile-head">
        <PlayerProfileCard
          player={p}
          hint={<EloHint player={p} />}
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
        />
        {club && (
          <div className="profile-clubs" aria-label="Клуб игрока" role="group">
            <ClubTile
              club={club}
              count={
                d.players.filter((member) => isMember(member, club)).length
              }
            />
          </div>
        )}
      </section>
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
    treasury: !inAdmin && !!u.id && u.clubId === club.id,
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
  if (!tab && !inAdmin)
    return (
      <ClubOverview club={club} members={members} owned={owned} games={games}>
        {bar}
      </ClubOverview>
    )
  return (
    <>
      <ClubHeader club={club} count={members.length} />
      {bar}
      {tab === 'treasury' ? (
        <ClubTreasury club={club} />
      ) : tab === 'log' ? (
        <ClubLog target={club.id} d={d} />
      ) : tab === 'team' ? (
        <Team scope="club" target={club.id} d={d} />
      ) : tab === 'applications' ? (
        <Applications target={club.id} d={d} />
      ) : inAdmin && !tab ? (
        <div className="account-actions">
          <Editor kind="ratings" clubs={d.clubs} clubId={club.id} />
          <Editor
            kind="tournaments"
            players={d.players}
            clubs={d.clubs}
            clubId={club.id}
          />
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
  const u = useManagement()
  const can = (key: string) => eventRight(u, e.id, key)
  const current = games.filter((g) => g.eventId === e.id)
  if (e.kind === 'tournaments')
    return <TournamentPage e={e} d={d} games={current} tab={tab || ''} />
  const actions = {
    team: can('staff'),
    settings: (!e.closed && can('settings')) || can('delete') || can('finish'),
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
        {!e.closed && can('play') && (
          <CreateGameButton eventId={e.id} label="Создать игру" />
        )}
      </Controls>
      {tab === 'team' ? (
        <Team scope="rating" target={e.id} d={d} />
      ) : tab === 'games' ? (
        <EventGames games={current} closed={e.closed} />
      ) : (
        <CompetitionStandings
          event={e}
          players={d.players}
          games={current}
          self={u.id}
        />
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
      <article className="app-panel game-protocol">
        <GameHeader
          variant="protocol"
          game={game}
          event={e}
          canJudge={
            !game.archived &&
            !e?.closed &&
            gameControl(user, game.eventId, game.canEdit, game.table)
          }
        />
        {game.outcome && (
          <div className="game-scoreboard">
            <GamePreview players={game.players} ciEnabled={game.ciEnabled} />
            <EloExclusion code={game.eloExclusion} />
          </div>
        )}
        {game.canAnnul && eventRight(user, game.eventId, 'annul') && (
          <footer className="account-actions">
            <Annul game={game} />
          </footer>
        )}
      </article>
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
  const needsHistory = inAdmin
    ? !['shop', 'balances', 'news'].includes(section)
    : !(
        (!key && (section === 'players' || section === 'clubs')) ||
        (section === 'clubs' &&
          [
            'players',
            'treasury',
            'applications',
            'team',
            'log',
            'settings',
          ].includes(tab ?? '')) ||
        (section === 'tournaments' && !!key && !tab) ||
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
