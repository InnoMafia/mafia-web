import { quantity } from '@/lib/quantity'
import type { ReactNode } from 'react'
import {
  CalendarDays,
  ChevronRight,
  Info,
  Layers,
  MapPin,
  Radio,
  Users,
} from '@/components/icons'
import { Panel, Person, playerCount } from './cards'
import { fmt, participationFee } from './api'
import type { Props } from './tournament-api'
import './tournament-overview.css'

const dates = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
function duration(date: string, days: number) {
  if (!date) return days > 1 ? quantity(days, 'день', 'дня', 'дней') : ''
  const first = new Date(date)
  if (Number.isNaN(first.getTime())) return ''
  if (days <= 1) return dates.format(first)
  const last = new Date(first)
  last.setUTCDate(last.getUTCDate() + days - 1)
  return dates.formatRange(first, last)
}

function ExternalLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a
      className="deck-line cup-external"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <ChevronRight size={17} />
    </a>
  )
}

export function TournamentOverview({
  c,
  d,
  e,
  hidden,
  children,
}: Pick<Props, 'c' | 'd' | 'e'> & { hidden: boolean; children: ReactNode }) {
  const x = c.Settings
  const club = d.clubs.find((a) => a.id === e.clubId)
  const owner = d.players.find((p) => p.id === club?.ownerId)
  const head = d.players.find((p) => p.id === x.Head)
  const count = c.Members.filter((m) => m.Confirmed && !m.DQ).length
  const date = duration(x.Date, x.Days)
  const place = [x.Country, x.Region, x.City, x.Address]
    .filter(Boolean)
    .join(', ')
  const series = [x.Series, x.SeriesStage].filter(Boolean).join(' · ')
  const details = date || place || series || x.Description
  return (
    <div className="deck-layout cup-overview">
      <div className="deck-stack">
        <Panel title="О турнире" icon={Info}>
          {details && (
            <div className="cup-intro">
              {series && <strong>{series}</strong>}
              {date && (
                <div>
                  <CalendarDays size={19} />
                  {date}
                </div>
              )}
              {place && (
                <div>
                  <MapPin size={19} />
                  {place}
                </div>
              )}
              {x.Description && <p>{x.Description}</p>}
            </div>
          )}
          <dl className="cup-facts">
            <div>
              <dt>Формат</dt>
              <dd>{x.Teams ? 'Командный' : 'Личный'}</dd>
            </div>
            <div>
              <dt>Участники</dt>
              <dd>
                {count}
                {x.Capacity > 0 && <span> из {x.Capacity}</span>}
              </dd>
            </div>
            <div>
              <dt>Взнос</dt>
              <dd>
                {x.Cost ? participationFee(x.Cost, x.Currency) : 'Бесплатно'}
              </dd>
            </div>
          </dl>
          {x.Social && (
            <ExternalLink url={x.Social}>Страница турнира</ExternalLink>
          )}
        </Panel>
        {c.Stages.length > 0 && (
          <Panel
            title="Программа"
            icon={Layers}
            action={
              !hidden &&
              c.Fixtures.length > 0 && (
                <span>
                  Сыграно {c.Fixtures.filter((f) => f.Finished).length} из{' '}
                  {c.Fixtures.length}
                </span>
              )
            }
          >
            <ol>
              {c.Stages.map((s, i) => (
                <li className="deck-line cup-stage" key={i}>
                  <span>{i + 1}</span>
                  <div>
                    <b>
                      {s.Name}
                      {s.Final &&
                        s.Name.toLowerCase() !== 'финал' &&
                        ' · Финал'}
                    </b>
                    <small>
                      {[
                        playerCount(s.Count),
                        quantity(s.Rounds, 'тур', 'тура', 'туров'),
                        s.Swiss && 'Швейцарская система',
                        s.Factor !== 1 && 'Коэффициент ×' + fmt(s.Factor),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        )}
      </div>
      <div className="deck-stack cup-aside">
        {children}
        {(owner || head) && (
          <Panel title="Организаторы" icon={Users}>
            {owner && (
              <div className="deck-line cup-contact">
                <small>
                  {owner.id === head?.id
                    ? 'Организатор и главный судья'
                    : 'Организатор'}
                </small>
                <Person p={owner} />
              </div>
            )}
            {head && owner?.id !== head.id && (
              <div className="deck-line cup-contact">
                <small>Главный судья</small>
                <Person p={head} />
              </div>
            )}
          </Panel>
        )}
        {(x.Stream || x.Streams.length > 0) && (
          <Panel title="Трансляции" icon={Radio}>
            {x.Stream && (
              <ExternalLink url={x.Stream}>Смотреть эфир</ExternalLink>
            )}
            {x.Streams.map((v, i) => (
              <ExternalLink key={i} url={v.URL}>
                День {v.Day} · Стол {v.Table}
              </ExternalLink>
            ))}
          </Panel>
        )}
      </div>
    </div>
  )
}
