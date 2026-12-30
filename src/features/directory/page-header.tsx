import { ClubArtwork } from './club-artwork'
import type { ReactNode } from 'react'
import { inAdmin } from '../access/management'
import { type Club, type Competition, type Directory, isMember } from './api'
import { ClubTile } from './catalog'
import { EventLogo } from './event-logo'

export function PageHeader({
  art,
  club,
  title,
  icon,
  info,
  aside,
  description,
  contacts,
}: {
  club?: Club
  art?: Competition['kind']
  title: string
  icon: ReactNode
  info: ReactNode
  aside?: ReactNode
  description?: ReactNode
  contacts?: ReactNode
}) {
  const banner = !inAdmin && art
  return (
    <section className="profile-head">
      <div
        className={
          banner ? 'section-banner profile-id' : 'app-panel profile-id'
        }
        data-art={inAdmin ? undefined : art}
      >
        {club && <ClubArtwork style={club.clubStyle} />}
        {icon}
        <div className="profile-text">
          <h1>{title}</h1>
          {info && <div className="club-meta">{info}</div>}
          {description}
        </div>
        {contacts}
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
