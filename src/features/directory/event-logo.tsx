import './event-logo.css'
import { ChartColumn, Trophy } from '@/components/icons'
import { Avatar } from '../access/account'
import type { Competition } from './api'

export function EventLogo({ event }: { event: Competition }) {
  const cup = event.kind === 'tournaments'
  const Icon = cup ? Trophy : ChartColumn
  return (
    <span className="event-mark" aria-hidden>
      <Avatar
        scope={cup ? 'tournament' : 'rating'}
        id={event.id}
        fallback={
          <span className="event-emblem">
            <Icon />
          </span>
        }
      />
    </span>
  )
}
