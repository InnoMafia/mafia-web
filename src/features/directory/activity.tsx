import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, X } from '@/components/icons'
import type { GameSummary } from '../games/game-api'
import { PlayerHistory } from './player-history'
import { playerResults } from '../games/player-results'
import { Panel } from './cards'
import type { Directory } from './api'
import './activity.css'

const month = new Intl.DateTimeFormat('ru', { month: 'short' })
const longDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
})
const plurals = new Intl.PluralRules('ru')
const maxWeeks = 52

function calendar(games: GameSummary[], today: Date) {
  const byDay = new Map<string, GameSummary[]>()
  for (const game of games) {
    if (!game.createdAt || game.excluded || !game.outcome) continue
    const day = new Date(game.createdAt).toDateString()
    const list = byDay.get(day) ?? []
    list.push(game)
    byDay.set(day, list)
  }
  const weekday = (today.getDay() + 6) % 7
  const start = today.getDate() - weekday - (maxWeeks - 1) * 7
  return Array.from({ length: maxWeeks * 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), start + i)
    const played = byDay.get(date.toDateString()) ?? []
    const count = played.length
    const form = plurals.select(count)
    const label =
      longDate.format(date) +
      ' · ' +
      count +
      (form === 'one' ? ' игра' : form === 'few' ? ' игры' : ' игр')
    return { date, played, count, label, future: date > today }
  })
}

export function Activity({
  games,
  d,
  playerId,
}: {
  games: GameSummary[]
  d: Directory
  playerId: string
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const [today] = useState(() => new Date())
  const days = useMemo(() => calendar(games, today), [games, today])
  const grid = useRef<HTMLDivElement>(null)
  const [weeks, setWeeks] = useState(maxWeeks)
  const [detail, setDetail] = useState('')
  const [focused, setFocused] = useState<number | null>(null)
  useLayoutEffect(() => {
    const node = grid.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      // Reserve the first column for labels and fit only whole weeks.
      setWeeks(
        Math.max(
          1,
          Math.min(maxWeeks, Math.floor((entry.contentRect.width - 26) / 17)),
        ),
      )
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const first = (maxWeeks - weeks) * 7
  const last = days.length - 7 + ((today.getDay() + 6) % 7)
  const current = focused !== null && focused >= first ? focused : last
  const day = selected === null ? null : days[selected]
  function closeDay() {
    setSelected(null)
    grid.current
      ?.querySelector<HTMLButtonElement>('[tabindex="0"]')
      ?.focus({ preventScroll: true })
  }
  return (
    <>
      <Panel
        title="Активность"
        icon={CalendarDays}
        action={
          <span className="activity-detail">
            {detail !== day?.label && detail}
          </span>
        }
      >
        <div className="activity-year">
          <div
            ref={grid}
            className="activity-grid"
            style={{
              gridTemplateColumns: '26px repeat(' + weeks + ',minmax(0,1fr))',
            }}
            onMouseLeave={() => setDetail('')}
            onBlur={() => setDetail('')}
          >
            {['Пн', 'Ср', 'Пт'].map((day, i) => (
              <span
                key={day}
                className="activity-weekday"
                aria-hidden
                style={{ gridColumn: 1, gridRow: 2 + i * 2 }}
              >
                {day}
              </span>
            ))}
            {days.slice(first).map(({ date, count, label, future }, i) => {
              const col = 2 + Math.floor(i / 7)
              const pos = first + i
              const style = { gridColumn: col, gridRow: 2 + (i % 7) }
              return (
                <Fragment key={pos}>
                  {i % 7 === 0 && date.getDate() <= 7 && col < weeks && (
                    <span
                      className="activity-month"
                      aria-hidden
                      style={{ gridColumn: col, gridRow: 1 }}
                    >
                      {month.format(date).replace('.', '')}
                    </span>
                  )}
                  {future ? (
                    <span
                      aria-hidden
                      className="activity-day"
                      style={style}
                      onMouseEnter={() => setDetail('')}
                    />
                  ) : (
                    <button
                      type="button"
                      className="activity-day"
                      style={style}
                      aria-label={date.getFullYear() + ' · ' + label}
                      data-level={Math.min(count, 4)}
                      tabIndex={current === pos ? 0 : -1}
                      onMouseEnter={() => setDetail(label)}
                      aria-expanded={selected === pos}
                      onClick={() => {
                        setFocused(pos)
                        setSelected(selected === pos ? null : pos)
                        setDetail(label)
                      }}
                      onFocus={() => {
                        setFocused(pos)
                        setDetail(label)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setSelected(null)
                          return
                        }
                        const steps: Record<string, number> = {
                          ArrowLeft: -7,
                          ArrowRight: 7,
                          ArrowUp: -1,
                          ArrowDown: 1,
                          Home: -i,
                          End: last - pos,
                        }
                        if (!Object.hasOwn(steps, e.key)) return
                        e.preventDefault()
                        const buttons = grid.current?.querySelectorAll('button')
                        buttons?.[i + steps[e.key]]?.focus()
                      }}
                    />
                  )}
                </Fragment>
              )
            })}
          </div>
        </div>
      </Panel>
      {day && (
        <PlayerHistory
          d={d}
          results={playerResults(day.played, playerId, 0)}
          title={day.label}
          action={
            <button
              type="button"
              className="activity-close"
              aria-label="Закрыть игры за день"
              onClick={closeDay}
            >
              <X size={16} aria-hidden />
            </button>
          }
        />
      )}
    </>
  )
}
