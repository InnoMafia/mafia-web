import { ClubBanner } from '../games/dashboard'
import { searchTerms } from '@/lib/search'
import { CatalogFilters, SearchBox } from './catalog-filters'
import { useMemo, useState } from 'react'
import { CalendarDays, ChevronRight, MapPin, Users } from 'lucide-react'
import { MemberActions, type ClubActions } from './member-actions'
import { grantPolicy } from '../access/rights'
import { Avatar, useAccount, useManagement } from '../access/account'
import { adminPrefix, inAdmin, clubRight } from '../access/management'
import { type Club, type Profile, titles, eventLink, personalClub } from './api'
import { ClubMark, playerCount } from './cards'
import { EventCounts } from './event-counts'
import { EventLogo } from './event-logo'
import { Editor } from './editor'
import {
  catalogEntries,
  emptyFilters,
  eventDate,
  filterFields,
  rounds,
  selectEntries,
  type CatalogProps,
  type Entry,
} from './catalog-model'
import './catalog.css'

export function ClubTile({
  club,
  count,
  compact = false,
  prefix = '',
}: {
  club: Club
  count: number
  compact?: boolean
  prefix?: string
}) {
  return (
    <a
      className="app-panel dir-card dir-club-card"
      href={prefix + '/clubs/' + club.alias}
    >
      <ClubMark club={club} />
      <div>
        <h3>{club.name}</h3>
        <span className="club-alias">@{club.alias}</span>
        <div className="club-facts">
          {club.city && (
            <span>
              <MapPin size={15} aria-hidden />
              {club.city}
            </span>
          )}
          {compact ? (
            <EventCounts players={count} />
          ) : (
            <span>
              <Users size={15} aria-hidden />
              {playerCount(count)}
            </span>
          )}
        </div>
      </div>
      <ChevronRight size={17} aria-hidden />
    </a>
  )
}

function PlayerCard({
  player,
  club,
  role,
  member,
}: {
  member?: ClubActions
  player: Profile
  club?: Club
  role?: string
}) {
  const link = (
    <a
      className="app-panel dir-card dir-player-card"
      href={adminPrefix + '/players/' + player.alias}
    >
      <span className="dir-icon" aria-hidden="true">
        <Avatar
          scope="player"
          id={player.id}
          fallback={Array.from(player.name)[0]?.toUpperCase()}
        />
      </span>
      <div>
        <h3>
          {player.name}
          {role && <small> · {role}</small>}
        </h3>
        <div className="player-aliases">
          <span>
            <span className="sr-only">Игрок </span>@{player.alias}
          </span>
          {club && (
            <span className="club-alias">
              <span className="sr-only">Клуб </span>@{club.alias}
            </span>
          )}
        </div>
      </div>
      {!member && <ChevronRight size={17} aria-hidden="true" />}
    </a>
  )
  if (!member) return link
  return (
    <div className="member-card">
      {link}
      <MemberActions player={player} {...member} />
    </div>
  )
}

function EventCard({
  row,
  archive,
}: {
  archive: boolean
  row: Extract<Entry, { type: 'event' }>
}) {
  const { event: e, club, city, count, games } = row
  const cup = e.kind === 'tournaments'
  const date = cup ? eventDate(e) : ''
  const tours = cup ? rounds(e) : undefined
  const showClosed = e.closed && !archive
  return (
    <a
      className="app-panel dir-card event-tile"
      href={adminPrefix + eventLink(e)}
    >
      <div className="event-main">
        <EventLogo event={e} />
        <div className="event-title">
          <h3>{e.name}</h3>
          {club && <span className="club-alias">@{club.alias}</span>}
          {cup && (date || city) && (
            <div className="event-details">
              {date && (
                <span>
                  <CalendarDays aria-hidden />
                  <time dateTime={e.startDate}>{date}</time>
                </span>
              )}
              {city && (
                <span>
                  <MapPin aria-hidden />
                  {city}
                </span>
              )}
            </div>
          )}
        </div>
        <ChevronRight className="event-arrow" size={17} aria-hidden />
      </div>
      {(count > 0 || (cup ? !!tours : games > 0) || showClosed) && (
        <div className="event-stats">
          <EventCounts
            players={count}
            games={cup ? undefined : games}
            rounds={tours}
          />
          {showClosed && <span className="event-closed">Завершён</span>}
        </div>
      )}
    </a>
  )
}

function CatalogGroup({
  title,
  rows,
  memberClub,
  archive = false,
}: {
  archive?: boolean
  title?: string
  rows: Entry[]
  memberClub?: Club
}) {
  const u = useManagement()
  const canRemove = !!memberClub && clubRight(u, memberClub.id, 'remove')
  const staff =
    memberClub && clubRight(u, memberClub.id, 'staff')
      ? grantPolicy(u, 'club', memberClub.id)
      : undefined
  function actions(player: Profile): ClubActions | undefined {
    if (!memberClub || player.id === u.id || player.id === memberClub.ownerId)
      return
    const grant = staff?.byID.get(player.id)
    const policy =
      staff?.eligible(player) && (!grant || staff.canEdit(grant))
        ? staff
        : undefined
    if (canRemove || policy) return { club: memberClub, canRemove, policy }
  }
  if (!rows.length) return null
  return (
    <div className="catalog-group">
      {title && (
        <h3>
          {title}
          <span>{rows.length}</span>
        </h3>
      )}
      <div className="dir-grid">
        {rows.map((row) =>
          row.type === 'player' ? (
            <PlayerCard
              key={row.id}
              player={row.player}
              club={row.club}
              role={row.role}
              member={actions(row.player)}
            />
          ) : row.type === 'club' ? (
            <ClubTile
              key={row.id}
              club={row.club}
              count={row.count}
              compact
              prefix={adminPrefix}
            />
          ) : (
            <EventCard archive={archive} key={row.id} row={row} />
          ),
        )}
      </div>
    </div>
  )
}
export function Catalog({ kind, d, games, club }: CatalogProps) {
  const account = useAccount()
  const events = kind === 'ratings' || kind === 'tournaments'
  const root = !inAdmin && !club
  const split = root && events
  const [query, setQuery] = useState('')
  const [archive, setArchive] = useState(false)
  const [filters, setFilters] = useState(emptyFilters)
  const publicClubs = root && kind === 'clubs'
  const myClub = publicClubs ? personalClub(d, account) : undefined
  const entries = useMemo(() => {
    const all = catalogEntries({ kind, d, games, club }, account)
    return publicClubs ? all.filter((r) => !r.mine) : all
  }, [kind, d, games, club, account, publicClubs])
  const visible = useMemo(
    () =>
      entries.filter(
        (r) => !split || r.type !== 'event' || r.event.closed === archive,
      ),
    [entries, split, archive],
  )
  const options = useMemo(
    () =>
      kind === 'players'
        ? null
        : filterFields(entries, kind, archive, !!club, split),
    [entries, kind, archive, club, split],
  )
  const words = searchTerms(query)
  const matching = visible.filter((r) => words.every((w) => r.text.includes(w)))
  const rows = options ? selectEntries(matching, filters, archive) : matching
  const active = options?.fields.some((f) => filters[f.key].length)
  const owned = split && account.id ? rows.filter((r) => r.mine) : []
  const label = titles[kind].toLowerCase()
  function clear() {
    setFilters(emptyFilters)
    setQuery('')
  }
  function changeArchive(past: boolean) {
    if (archive === past) return
    setArchive(past)
    if (kind === 'tournaments') setFilters({ ...filters, extra: [] })
  }
  return (
    <section
      className="catalog"
      data-kind={kind}
      data-art={root ? kind : undefined}
    >
      {myClub && <ClubBanner d={d} club={myClub} />}
      <div
        className={
          root && !myClub ? 'catalog-heading section-banner' : 'catalog-heading'
        }
      >
        <h2>
          {publicClubs ? 'Все клубы' : titles[kind]}{' '}
          <span aria-live="polite">{rows.length}</span>
        </h2>
        {split && (
          <div className="catalog-tabs" role="group" aria-label="Статус">
            <button
              type="button"
              aria-pressed={!archive}
              onClick={() => changeArchive(false)}
            >
              Активные
            </button>
            <button
              type="button"
              aria-pressed={archive}
              onClick={() => changeArchive(true)}
            >
              Архив
            </button>
          </div>
        )}
        <div className="catalog-actions">
          <Editor kind={kind} clubs={d.clubs} clubId={club?.id} />
        </div>
      </div>
      {options && kind !== 'players' ? (
        <CatalogFilters
          fields={options.fields}
          sort={options.sort}
          entries={matching}
          query={query}
          onQuery={setQuery}
          label={'Поиск в разделе «' + titles[kind] + '»'}
          value={filters}
          onChange={setFilters}
          clear={clear}
        />
      ) : (
        <div className="catalog-filters">
          <SearchBox label="Поиск игроков" value={query} onChange={setQuery} />
        </div>
      )}
      {owned.length > 0 ? (
        <>
          <CatalogGroup archive={archive} title={'Мои ' + label} rows={owned} />
          <CatalogGroup
            archive={archive}
            title={'Остальные ' + label}
            rows={rows.filter((r) => !r.mine)}
          />
        </>
      ) : (
        <CatalogGroup
          archive={archive}
          rows={rows}
          memberClub={kind === 'players' ? club : undefined}
        />
      )}
      {!rows.length && (
        <div className="dir-empty">
          {query || active ? (
            <>
              <p>Ничего не найдено</p>
              <button className="catalog-reset" type="button" onClick={clear}>
                {kind === 'players'
                  ? 'Очистить поиск'
                  : 'Сбросить поиск и фильтры'}
              </button>
            </>
          ) : myClub ? (
            'Других клубов пока нет'
          ) : (
            'Здесь пока нет записей'
          )}
        </div>
      )}
    </section>
  )
}
