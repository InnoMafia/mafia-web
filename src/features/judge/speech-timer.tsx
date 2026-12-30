import { Button } from '@/components/ui/button'
import { Pause, Play, RotateCcw, Square } from '@/components/icons'
import { useEffect, useState } from 'react'
import { countdownDurations, type SendAction } from './game'
import { playerLabel, type Game } from './game-state'
import { remainingTime, type Timer } from './local-timer'

export function SpeechTimer({
  game,
  timer,
  send,
}: {
  game: Game
  timer: Timer
  send: SendAction
}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const deadline = timer.deadline
    if (deadline === null) return
    const tick = () => {
      const at = Date.now()
      setNow(at)
      if (at >= deadline) window.clearInterval(interval)
    }
    const interval = window.setInterval(tick, 100)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', tick)
    }
  }, [timer.deadline])

  const left = remainingTime(timer, now)
  const seconds = Math.ceil(left / 1000)
  const running = timer.deadline !== null && left > 0
  const time =
    String(Math.floor(seconds / 60)).padStart(2, '0') +
    ':' +
    String(seconds % 60).padStart(2, '0')
  const speaker =
    timer.speaker === null ? null : playerLabel(game, timer.speaker)
  const status =
    timer.mode === 'countdown'
      ? 'Общий отсчёт'
      : speaker
        ? (left === 0
            ? 'Последним говорил '
            : timer.farewell
              ? 'Уходящая минута · '
              : 'Говорит ') + speaker
        : 'Готов к запуску'

  const total = (timer.duration + (timer.extra ? 30 : 0)) * 1000
  return (
    <section className="judge-panel judge-timer" aria-label="Таймер">
      <div
        className="judge-clock"
        data-running={running}
        data-urgent={seconds <= 10 && seconds > 0}
      >
        <svg
          viewBox="0 0 236 236"
          fill="none"
          strokeWidth="14"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="clock-gradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop stopColor="var(--primary)" />
              <stop offset="60%" stopColor="var(--accent-blue)" />
              <stop offset="100%" stopColor="var(--steel)" />
            </linearGradient>
          </defs>
          <circle cx="118" cy="118" r="107" stroke="white" opacity=".07" />
          <circle
            className="judge-progress"
            cx="118"
            cy="118"
            r="107"
            pathLength="1"
            stroke="url(#clock-gradient)"
            strokeLinecap="round"
            strokeDasharray="1"
            strokeDashoffset={1 - Math.min(1, left / total)}
            transform="rotate(-90 118 118)"
          />
        </svg>
        <span
          className="judge-time"
          role="timer"
          data-expired={left === 0}
          aria-label={'Осталось ' + time}
        >
          {time}
        </span>
      </div>
      <p className="judge-timer-status">{status}</p>
      <div
        className="judge-controls"
        role="group"
        aria-label="Управление таймером"
      >
        <Button
          className="judge-compact judge-primary"
          title={running ? 'Пауза' : 'Запустить'}
          aria-label={running ? 'Приостановить таймер' : 'Запустить таймер'}
          disabled={left === 0}
          onClick={() => send({ type: running ? 'pause' : 'start' })}
        >
          {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {running ? 'Пауза' : 'Старт'}
        </Button>
        <Button
          className="judge-compact judge-secondary"
          title="Остановить"
          aria-label="Остановить таймер"
          disabled={left === 0}
          onClick={() => send({ type: 'stop' })}
        >
          <Square aria-hidden="true" /> Стоп
        </Button>
        <Button
          className="judge-compact judge-secondary"
          title="Перезапустить"
          aria-label="Перезапустить таймер"
          onClick={() => send({ type: 'restart' })}
        >
          <RotateCcw aria-hidden="true" /> Рестарт
        </Button>
      </div>
      <div className="judge-controls" role="group" aria-label="Общий отсчёт">
        {countdownDurations.map((duration) => (
          <Button
            className="judge-compact judge-secondary"
            key={duration}
            aria-label={'Общий отсчёт ' + duration + ' секунд'}
            aria-pressed={
              timer.mode === 'countdown' &&
              timer.duration === duration &&
              left > 0
            }
            onClick={() => send({ type: 'countdown', duration })}
          >
            {duration} с
          </Button>
        ))}
      </div>
    </section>
  )
}
