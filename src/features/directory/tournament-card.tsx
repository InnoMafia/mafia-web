import type { ReactNode } from 'react'
import { CalendarDays, ChevronRight, MapPin } from '@/components/icons'
import { quantity } from '@/lib/quantity'
import { eventLink, participationFee, type Club, type Competition } from './api'
import { eventDate, rounds } from './catalog-model'
import { EventCounts } from './event-counts'
import { EventLogo } from './event-logo'
import './tournament-card.css'

type TournamentCardProps = {
  event: Competition
  club?: Club
  prefix?: string
  archive?: boolean
  embedded?: boolean
  children?: ReactNode
}

export function TournamentCard({
  event,
  club,
  prefix = '',
  archive = false,
  embedded = false,
  children,
}: TournamentCardProps) {
  const date = eventDate(event)
  const city = event.city.trim()
  const tours = rounds(event)
  const players = new Set(event.roster).size
  return (
    <a
      href={prefix + eventLink(event)}
      className={
        embedded
          ? 'tournament-card deck-line'
          : 'tournament-card app-panel dir-card'
      }
    >
      <div className="event-main">
        <EventLogo event={event} />
        <div className="event-title">
          <h3>{event.name}</h3>
          <div className="tournament-meta">
            {club && <span className="club-alias">@{club.alias}</span>}
            {city && (
              <span>
                <MapPin size={15} aria-hidden />
                {city}
              </span>
            )}
            {event.cost > 0 && (
              <span className="tournament-fee" title="Взнос за участие">
                {participationFee(event.cost, event.currency)}
              </span>
            )}
            {event.closed && !archive && (
              <span className="event-closed">Завершён</span>
            )}
          </div>
        </div>
        <ChevronRight className="event-arrow" size={16} aria-hidden />
      </div>
      {(date || players > 0 || tours > 0) && (
        <div className="tournament-facts">
          {date && (
            <time dateTime={event.startDate}>
              <CalendarDays size={17} aria-hidden />
              {date}
            </time>
          )}
          {(players > 0 || tours > 0) && (
            <div className="tournament-counts">
              {tours > 0 && (
                <span>{quantity(tours, 'тур', 'тура', 'туров')}</span>
              )}
              <EventCounts players={players} />
            </div>
          )}
        </div>
      )}
      {children}
    </a>
  )
}
