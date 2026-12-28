import type { ReactNode } from 'react'
import { inAdmin } from '../access/management'
import { type Competition, type Directory, isMember } from './api'
import { ClubTile } from './catalog'
import { EventLogo } from './event-logo'

export function PageHeader({
  art,
  title,
  icon,
  info,
  action,
  aside,
  description,
}: {
  art: 'don' | 'games' | 'clubs' | Competition['kind']
  title: string
  icon: ReactNode
  info: ReactNode
  action?: ReactNode
  aside?: ReactNode
  description?: string
}) {
  return (
    <section className="profile-head">
      <div
        className={
          inAdmin ? 'app-panel profile-id' : 'section-banner profile-id'
        }
        data-art={inAdmin ? undefined : art}
      >
        {icon}
        <div className="profile-text">
          <h1>{title}</h1>
          {info && <div className="club-meta">{info}</div>}
          {description && <p className="club-description">{description}</p>}
        </div>
        {action}
      </div>
      {aside}
    </section>
  )
}

export function EventHeader({
  event,
  d,
  children,
}: {
  event: Competition
  d: Directory
  children: ReactNode
}) {
  const club = d.clubs.find((c) => c.id === event.clubId)
  return (
    <>
      <PageHeader
        art={event.kind}
        title={event.name}
        icon={<EventLogo event={event} />}
        info={children}
        aside={
          club && (
            <div
              className="profile-clubs"
              role="group"
              aria-label="Клуб-организатор"
            >
              <ClubTile
                club={club}
                count={d.players.filter((p) => isMember(p, club)).length}
              />
            </div>
          )
        }
      />
    </>
  )
}
