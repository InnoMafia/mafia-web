import { EventCounts } from './event-counts'
import { PageHeader } from './page-header'
import type { ReactNode } from 'react'
import {
  ChartColumn,
  ChevronRight,
  MapPin,
  Trophy,
  Users,
  Send,
} from 'lucide-react'
import { Avatar } from '../access/account'
import type { GameSummary } from '../games/game-api'
import { ClubMark, Panel, playerCount } from './cards'
import { eventLink, type Profile, type Club, type Competition } from './api'

function Contacts({ club }: { club: Club }) {
  const { address, telegram, vk } = club
  if (!address && !telegram && !vk) return null
  return (
    <div className="club-contact-line">
      {address && (
        <>
          <span>
            <MapPin size={17} />
            {address}
          </span>
        </>
      )}
      {(telegram || vk) && (
        <div className="club-social">
          {telegram && (
            <a href={telegram} target="_blank" rel="noopener noreferrer">
              <Send size={17} />
              Telegram
            </a>
          )}
          {vk && (
            <a href={vk} target="_blank" rel="noopener noreferrer">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                <rect width="24" height="24" fill="#2586ff" rx="7" />
                <path
                  d="M4 7h3q.7 6 3.8 7V7h2.7v4.1Q16 10.6 17 7h3q-.7 3.1-3.6 5.2 3.1 1.7 4 5.2h-3q-1.4-3.2-3.9-3.6v3.6C8 17.4 4.2 14.2 4 7"
                  fill="white"
                />
              </svg>
              ВКонтакте
            </a>
          )}
        </div>
      )}
    </div>
  )
}

export function ClubHeader({
  club,
  count,
  overview = false,
}: {
  club: Club
  count: number
  overview?: boolean
}) {
  return (
    <>
      <PageHeader
        art="clubs"
        title={club.name}
        icon={<ClubMark club={club} />}
        info={
          <>
            <span className="club-alias">@{club.alias}</span>
            {club.city && <span>{club.city}</span>}
            <span>{playerCount(count)}</span>
          </>
        }
        description={overview ? club.description : undefined}
      />
      {overview && <Contacts club={club} />}
    </>
  )
}
type Props = {
  club: Club
  members: Profile[]
  owned: Competition[]
  games: GameSummary[]
  children: ReactNode
}
export function ClubOverview({ club, members, owned, games, children }: Props) {
  const base = '/clubs/' + club.alias
  const finished = new Map<string, number>()
  for (const g of games) {
    if (g.outcome && !g.excluded)
      finished.set(g.eventId, (finished.get(g.eventId) ?? 0) + 1)
  }
  const collections = [
    { kind: 'players', icon: Users, title: 'Игроки' },
    { kind: 'tournaments', icon: Trophy, title: 'Турниры' },
    { kind: 'ratings', icon: ChartColumn, title: 'Рейтинги' },
  ] as const
  return (
    <>
      <ClubHeader club={club} count={members.length} overview />
      {children}
      <div className="club-collections">
        {collections.map(({ kind, icon: Icon, title }) => {
          const people = kind === 'players'
          const list = people
            ? members.map((p) => ({
                id: p.id,
                href: '/players/' + p.alias,
                name: p.name,
                sub: '@' + p.alias,
              }))
            : owned
                .filter((e) => e.kind === kind)
                .map((e) => ({
                  id: e.id,
                  href: eventLink(e),
                  name: e.name,
                  sub: e.closed ? (
                    'Завершён'
                  ) : (
                    <EventCounts
                      players={
                        kind === 'tournaments'
                          ? e.roster.length
                          : e.standings.length
                      }
                      games={finished.get(e.id)}
                    />
                  ),
                }))
          if (!list.length) return null
          return (
            <Panel
              key={kind}
              icon={Icon}
              title={title}
              action={
                <a
                  className="collection-link"
                  href={base + '/' + kind}
                  aria-label={'Открыть раздел «' + title + '»'}
                >
                  <span className="club-count">{list.length}</span>
                  <ChevronRight size={18} />
                </a>
              }
            >
              {list.slice(0, 3).map((item) => (
                <a className="deck-line" href={item.href} key={item.id}>
                  <span className="deck-icon">
                    <Avatar
                      id={item.id}
                      scope={
                        people
                          ? 'player'
                          : kind === 'ratings'
                            ? 'rating'
                            : 'tournament'
                      }
                      fallback={
                        people ? (
                          Array.from(item.name)[0]?.toUpperCase()
                        ) : (
                          <Icon size={20} />
                        )
                      }
                    />
                  </span>
                  <span>
                    <b>{item.name}</b>
                    <small
                      className={people ? 'club-alias' : 'club-event-counts'}
                    >
                      {item.sub}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </a>
              ))}
            </Panel>
          )
        })}
      </div>
    </>
  )
}
