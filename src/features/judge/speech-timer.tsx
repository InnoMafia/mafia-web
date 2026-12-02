import { Button } from '@/components/ui/button'
import { Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { SendAction } from './game'
import { placeOf, playerLabel, type Game } from './game-state'
import { remainingTime, type NextSpeech, type Timer } from './local-timer'

export function SpeechTimer({
  game,
  timer,
  nextSpeech,
  onNextSpeech,
  send,
}: {
  game: Game
  timer: Timer
  nextSpeech: NextSpeech | null
  onNextSpeech: () => void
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
        : 'Таймер речи'

  return (
    <section className="judge-panel judge-timer" aria-label="Таймер">
      <div className="judge-clock">
        <span
          className="judge-time"
          role="timer"
          data-expired={left === 0}
          aria-label={'Осталось ' + time}
        >
          {time}
        </span>
        <span className="judge-muted">{status}</span>
      </div>
      <div
        className="judge-controls"
        role="group"
        aria-label="Управление таймером"
      >
        <Button
          className="judge-icon-button judge-primary"
          title={running ? 'Пауза' : 'Запустить'}
          aria-label={running ? 'Приостановить таймер' : 'Запустить таймер'}
          disabled={left === 0}
          onClick={() => send({ type: running ? 'pause' : 'start' })}
        >
          {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <Button
          className="judge-icon-button"
          title="Остановить"
          aria-label="Остановить таймер"
          disabled={left === 0}
          onClick={() => send({ type: 'stop' })}
        >
          <Square aria-hidden="true" />
        </Button>
        <Button
          className="judge-icon-button"
          title="Перезапустить"
          aria-label="Перезапустить таймер"
          onClick={() => send({ type: 'restart' })}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
        <Button
          className="judge-compact judge-primary"
          aria-label="Следующий говорящий"
          aria-keyshortcuts="N Т"
          title={
            nextSpeech
              ? playerLabel(game, nextSpeech.id) + ' · N / Т'
              : 'Нет следующего говорящего'
          }
          disabled={!nextSpeech}
          onClick={onNextSpeech}
        >
          <SkipForward aria-hidden="true" />
          {nextSpeech
            ? (nextSpeech.farewell ? 'Уходящая · №' : 'Следующий · №') +
              placeOf(game, nextSpeech.id) +
              ' · ' +
              nextSpeech.duration +
              ' с'
            : 'Следующий'}
        </Button>
      </div>
      <div className="judge-controls" role="group" aria-label="Общий отсчёт">
        {([10, 20, 40, 60] as const).map((duration) => (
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
      <div className="judge-settings">
        <label>
          <input
            type="checkbox"
            checked={game.hideRoles}
            onChange={(event) =>
              send({
                type: 'setting',
                key: 'hideRoles',
                value: event.currentTarget.checked,
              })
            }
          />
          Скрыть роли
        </label>
        <label>
          <input
            type="checkbox"
            checked={game.namedVoting}
            onChange={(event) =>
              send({
                type: 'setting',
                key: 'namedVoting',
                value: event.currentTarget.checked,
              })
            }
          />
          Поимённые голоса
        </label>
      </div>
    </section>
  )
}
