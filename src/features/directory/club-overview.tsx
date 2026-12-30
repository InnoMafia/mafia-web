import { TournamentCard } from './tournament-card'
import { EventCounts } from './event-counts'
import { PageHeader } from './page-header'
import { useId, useRef, useState, useLayoutEffect, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChartColumn,
  ChevronRight,
  MapPin,
  Trophy,
  Users,
} from '@/components/icons'
import { Avatar } from '../access/account'
import type { GameSummary } from '../games/game-api'
import { ClubMark, Panel, playerCount } from './cards'
import { eventLink, type Profile, type Club, type Competition } from './api'

function ClubDescription({ text }: { text: string }) {
  const id = useId()
  const paragraph = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflow, setOverflow] = useState(false)

  useLayoutEffect(() => {
    const node = paragraph.current
    if (!node || expanded) return
    const observer = new ResizeObserver(() => {
      setOverflow(node.scrollHeight > node.clientHeight + 1)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [expanded, text])

  return (
    <div className="club-description">
      <p
        id={id}
        ref={paragraph}
        className={expanded ? undefined : 'line-clamp-3'}
      >
        {text}
      </p>
      {(overflow || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Свернуть' : 'Ещё'}
        </button>
      )}
    </div>
  )
}

function Contacts({ club }: { club: Club }) {
  const { city, address, telegram, vk } = club
  const place = [city, address].filter(Boolean).join(', ')
  if (!place && !telegram && !vk) return null
  return (
    <div className="club-contact-line">
      {place && (
        <a
          className="club-address"
          href={'https://yandex.ru/maps/?text=' + encodeURIComponent(place)}
          target="_blank"
          rel="noopener noreferrer"
          title="Открыть в Яндекс Картах"
        >
          <MapPin aria-hidden size={19} />
          <span>{place}</span>
          <ArrowUpRight aria-hidden size={15} />
        </a>
      )}
      {(telegram || vk) && (
        <div className="club-social">
          {telegram && (
            <a href={telegram} target="_blank" rel="noopener noreferrer">
              <svg
                aria-hidden
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M21.3 2.1c1-.4 1.8.2 1.5 1.5l-3.5 16.4c-.2 1.1-.9 1.4-1.9.7l-6-4.4-2.9 2.8c-.4.4-.8.4-.8-.3l.4-5.2L18.6 5.7c.4-.4.1-.6-.4-.3L5.7 12.6l-4.1-1.3c-1.3-.4-1.3-1.2.2-1.8z" />
              </svg>
              Telegram
            </a>
          )}
          {vk && (
            <a href={vk} target="_blank" rel="noopener noreferrer">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
                <rect width="24" height="24" fill="currentColor" rx="7" />
                <path
                  d="M4 7h3q.7 6 3.8 7V7h2.7v4.1Q16 10.6 17 7h3q-.7 3.1-3.6 5.2 3.1 1.7 4 5.2h-3q-1.4-3.2-3.9-3.6v3.6C8 17.4 4.2 14.2 4 7"
                  fill="var(--background)"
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
    <PageHeader
      club={club}
      title={club.name}
      icon={<ClubMark club={club} />}
      info={
        <>
          <span className="club-alias">@{club.alias}</span>
          <span
            className="club-members"
            role="img"
            aria-label={playerCount(count)}
            title={playerCount(count)}
          >
            <Users aria-hidden size={18} />
            {count}
          </span>
        </>
      }
      description={
        overview &&
        club.description && <ClubDescription text={club.description} />
      }
      contacts={<Contacts club={club} />}
    />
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
          const list =
            kind === 'players' ? members : owned.filter((e) => e.kind === kind)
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
              {list.slice(0, 3).map((item) => {
                if ('kind' in item && item.kind === 'tournaments') {
                  return (
                    <TournamentCard
                      key={item.id}
                      event={item}
                      club={club}
                      embedded
                    />
                  )
                }
                const player = 'alias' in item
                const appearance = player ? item.appearance : undefined
                return (
                  <a
                    className="deck-line player-strip"
                    data-background={appearance?.background}
                    href={player ? '/players/' + item.alias : eventLink(item)}
                    key={item.id}
                  >
                    <span className="deck-icon" data-frame={appearance?.frame}>
                      <Avatar
                        id={item.id}
                        scope={player ? 'player' : 'rating'}
                        fallback={
                          player ? (
                            Array.from(item.name)[0]?.toUpperCase()
                          ) : (
                            <Icon size={20} />
                          )
                        }
                      />
                    </span>
                    <span>
                      <b>
                        <span data-nick={appearance?.nicknameColor}>
                          {item.name}
                        </span>
                      </b>
                      <small
                        className={player ? 'club-alias' : 'club-event-counts'}
                      >
                        {player ? (
                          '@' + item.alias
                        ) : item.closed ? (
                          'Завершён'
                        ) : (
                          <EventCounts
                            players={item.standings.length}
                            games={finished.get(item.id)}
                          />
                        )}
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </a>
                )
              })}
            </Panel>
          )
        })}
      </div>
    </>
  )
}
