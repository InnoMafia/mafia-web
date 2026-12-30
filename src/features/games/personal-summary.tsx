import { useQueries } from '@tanstack/react-query'
import { Armchair, ArrowRight, TrendingUp } from '@/components/icons'
import type { Competition, Profile } from '../directory/api'
import { nextSeat, tableURL } from '../directory/cards'
import { tournament } from '../directory/tournament-api'

export function WeeklyElo({ player }: { player: Profile }) {
  const week = player.eloWeek ?? []
  const delta = week.reduce((s, n) => s + n, 0)
  const values = [player.elo - delta]
  for (const change of week) values.push(values[values.length - 1] + change)
  const min = Math.min(...values)
  const range = Math.max(...values) - min
  return (
    <a className="app-panel home-elo" href={'/players/' + player.alias}>
      <div className="home-caption">
        <TrendingUp size={21} />
        Мой Elo
      </div>
      <div className="home-elo-chart">
        <strong>{player.elo}</strong>
        {week.length > 0 && (
          <svg
            viewBox="0 0 154 52"
            role="img"
            aria-label={'Elo за неделю от ' + values[0] + ' до ' + player.elo}
            preserveAspectRatio="none"
          >
            <polyline
              points={values
                .map((v, i) =>
                  [
                    3 + (148 * i) / week.length,
                    range ? 48 - (44 * (v - min)) / range : 26,
                  ].join(','),
                )
                .join(' ')}
              stroke="currentColor"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
      </div>
      <span>
        <b data-change={Math.sign(delta)}>
          {delta > 0 ? '+' : ''}
          {delta}
        </b>{' '}
        за неделю
      </span>
    </a>
  )
}

function activeDates(e: Competition) {
  if (!e.startDate) return true
  const now = new Date()
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const start = Date.parse(e.startDate)
  return day >= start && day < start + Math.max(1, e.days) * 86400000
}

export function HomeSeat({
  events,
  id,
}: {
  events: Competition[]
  id: string
}) {
  const tournaments = events.filter(
    (e) =>
      e.kind === 'tournaments' &&
      !e.closed &&
      e.rounds > 0 &&
      e.roster.includes(id),
  )
  const queries = useQueries({
    queries: tournaments.map((e) => ({
      queryKey: ['tournament', e.id, id, 'home'],
      queryFn: () => tournament(e.id),
      refetchInterval: 30000,
      retry: 1,
    })),
  })
  const seats = queries.flatMap(({ data }, index) => {
    const e = tournaments[index]
    const seat = data && nextSeat(data, id)
    return seat && (seat.Started || activeDates(e)) ? [{ seat, e }] : []
  })
  const current = seats.find((s) => s.seat.Started) ?? seats[0]
  if (!current) return null
  const { seat, e } = current
  return (
    <a className="app-panel home-seat" href={tableURL(e, seat)}>
      <div>
        <div className="home-caption">
          <Armchair size={21} />
          Моя рассадка
        </div>
        <h2>{e.name}</h2>
      </div>
      <dl>
        {[
          ['Тур', seat.Round],
          ['Стол', seat.Table],
          ['Место', seat.Players.indexOf(id) + 1],
        ].map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <span>
        Открыть стол <ArrowRight size={17} />
      </span>
    </a>
  )
}
