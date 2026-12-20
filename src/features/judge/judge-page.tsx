import { Button } from '@/components/ui/button'
import { AppNav } from '@/components/app-nav'
import {
  SkipForward,
  Eye,
  EyeOff,
  ClipboardList,
  NotebookPen,
} from 'lucide-react'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyGameAction,
  GameApiError,
  readSavedGame,
  type SavedGame,
} from '../games/game-api'
import { DeathReports } from './death-reports'
import type { GameAction, SendAction } from './game'
import { GameActions } from './game-actions'
import { placeOf, playerLabel } from './game-state'
import {
  canStopRoundSpeech,
  findNextSpeech,
  remainingTime,
  rememberSpeech,
  resetDayTimer,
  updateTimer,
  useLocalTimer,
} from './local-timer'
import { Nights } from './nights'
import { PlayerTable } from './player-table'
import { Voting } from './protocol'
import { SpeechTimer } from './speech-timer'
import './judge.css'

export default function JudgePage({ saved }: { saved: SavedGame }) {
  const [panel, setPanel] = useState('table')
  const [game, setGame] = useState(saved.game)
  const [saveError, setSaveError] = useState('')
  const [confirmation, setConfirmation] = useState<Extract<
    GameAction,
    { type: 'nominate' | 'shuffleSeating' | 'copySeating' }
  > | null>(null)
  const record = useRef(saved)
  const queue = useRef(Promise.resolve())
  const { timer, current: timerRef, replaceTimer } = useLocalTimer(saved.id)
  const pendingExtra = useRef<string | null>(null)
  const [expiredDeadline, setExpiredDeadline] = useState<number | null>(null)
  const deadline = timer.deadline
  const isExpired = deadline !== null && expiredDeadline === deadline

  const sendGame = useCallback(
    (action: GameAction, onComplete?: (accepted: boolean) => void) => {
      queue.current = queue.current.then(async () => {
        let accepted = false
        const previousDays = record.current.game.days.length
        try {
          record.current = await applyGameAction(record.current, action)
          setGame(record.current.game)
          setSaveError('')
          accepted = true
        } catch (error) {
          if (
            error instanceof GameApiError &&
            error.code === 9 &&
            (action.type === 'nominate' ||
              action.type === 'shuffleSeating' ||
              action.type === 'copySeating')
          ) {
            setConfirmation(action)
            return
          }
          setSaveError(
            action.type === 'copySeating' &&
              error instanceof GameApiError &&
              error.code === 3 &&
              error.detail
              ? error.detail
              : 'Сервер не подтвердил изменение игры.',
          )
          if (!(error instanceof GameApiError) || error.code !== 10) return
          try {
            record.current = await readSavedGame(record.current.id)
            setGame(record.current.game)
            setSaveError(
              'Игра изменилась в другом окне. Проверьте состояние и повторите действие.',
            )
          } catch {
            setSaveError('Не удалось загрузить актуальное состояние с сервера.')
          }
        } finally {
          if (record.current.game.days.length !== previousDays)
            replaceTimer(resetDayTimer(timerRef.current))
          onComplete?.(accepted)
        }
      })
    },
    [replaceTimer, timerRef],
  )

  const send = useCallback<SendAction>(
    (action) => {
      const at = Date.now()
      const current = timerRef.current
      switch (action.type) {
        case 'speech': {
          const next = rememberSpeech(
            updateTimer(current, action, at),
            record.current.game,
            action,
          )
          replaceTimer(next)
          if (next.speechId)
            sendGame({
              type: 'speechStarted',
              id: action.id,
              speechId: next.speechId,
            })
          return
        }
        case 'start':
        case 'pause':
        case 'restart':
        case 'stop':
        case 'countdown':
          replaceTimer(updateTimer(current, action, at))
          return
        case 'extraSpeech': {
          const { speechId } = current
          if (
            !speechId ||
            current.speaker !== action.id ||
            current.extra ||
            pendingExtra.current === speechId ||
            remainingTime(current, at) === 0
          )
            return
          pendingExtra.current = speechId
          sendGame(
            { type: 'extraSpeechPenalty', id: action.id, speechId },
            (accepted) => {
              if (pendingExtra.current === speechId) pendingExtra.current = null
              const current = timerRef.current
              if (
                !accepted ||
                current.speechId !== speechId ||
                current.remainingMs === 0
              )
                return
              const now = Date.now()
              const left = remainingTime(current, now) + 30_000
              replaceTimer({
                ...current,
                extra: true,
                remainingMs: left,
                deadline: current.deadline === null ? null : now + left,
              })
            },
          )
          return
        }
        case 'nominate':
          sendGame({
            ...action,
            speechId: action.confirmed
              ? action.speechId
              : current.speechId && remainingTime(current, at) > 0
                ? current.speechId
                : undefined,
          })
          return
        default:
          sendGame(action)
      }
    },
    [replaceTimer, sendGame, timerRef],
  )
  const copy = confirmation?.type === 'copySeating'
  const shuffle = confirmation?.type === 'shuffleSeating'
  const nextSpeech = findNextSpeech(game, timer)

  const startNextSpeech = useCallback(() => {
    void queue.current.then(() => {
      const next = findNextSpeech(record.current.game, timerRef.current)
      if (next) send(next)
    })
  }, [send, timerRef])

  useEffect(() => {
    if (confirmation) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.code !== 'KeyN' ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        (event.target instanceof Element &&
          event.target.closest(
            'input, textarea, select, [contenteditable], [role="dialog"], [role="alertdialog"]',
          ))
      )
        return
      const currentGame = record.current.game
      const currentTimer = timerRef.current
      if (findNextSpeech(currentGame, currentTimer)) {
        event.preventDefault()
        startNextSpeech()
      } else if (canStopRoundSpeech(currentGame, currentTimer)) {
        event.preventDefault()
        send({ type: 'stop' })
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [confirmation, send, startNextSpeech, timerRef])

  useEffect(() => {
    document.title = 'Судейский пульт · InnoMafia'
  }, [])

  useEffect(() => {
    if (deadline === null || isExpired) return
    const timeout = window.setTimeout(
      () => setExpiredDeadline(deadline),
      Math.max(0, deadline - Date.now()),
    )
    return () => window.clearTimeout(timeout)
  }, [deadline, isExpired])

  return (
    <div className="app-shell judge">
      <AppNav
        page="judge"
        onHome={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
            return
          event.preventDefault()
          const target = event.currentTarget.href
          void queue.current.then(() => window.location.assign(target))
        }}
      />
      <header className="judge-panel judge-header" id="console">
        <span className="judge-game-number">
          Игра {saved.number}
          {game.round && ' · Тур ' + game.round + ' · Стол ' + game.table}
        </span>
        <h1 className="app-title">Круг {game.days.length}</h1>
        <div className="judge-settings">
          <Button
            className="judge-compact judge-secondary judge-next"
            aria-label="Следующий говорящий"
            aria-keyshortcuts="N Т"
            title={
              nextSpeech
                ? playerLabel(game, nextSpeech.id) + ' · N / Т'
                : 'Нет следующего говорящего'
            }
            disabled={!nextSpeech}
            onClick={startNextSpeech}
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
          <label className="judge-compact judge-secondary">
            <input
              className="sr-only"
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
            {game.hideRoles ? <Eye /> : <EyeOff />}{' '}
            {game.hideRoles ? 'Показать роли' : 'Скрыть роли'}
          </label>
        </div>
      </header>
      {saveError && (
        <p className="mt-3 text-sm text-red-300" role="alert">
          {saveError}
        </p>
      )}
      <main className="judge-content">
        <div className="judge-layout" data-panel={panel}>
          <div className="judge-left">
            <div className="judge-tools">
              <SpeechTimer game={game} timer={timer} send={send} />
              <div
                role="group"
                aria-label="Раздел пульта"
                className="judge-panels"
              >
                {Object.entries({
                  table: 'Стол',
                  votes: 'Голосование',
                  nights: 'Ночи',
                }).map(([id, title]) => (
                  <button
                    type="button"
                    className="judge-compact judge-secondary"
                    key={id}
                    aria-pressed={panel === id}
                    onClick={(event) => {
                      setPanel(id)
                      event.currentTarget
                        .closest('.judge-layout')
                        ?.scrollIntoView({ block: 'start' })
                    }}
                  >
                    {title}
                  </button>
                ))}
              </div>
            </div>
            <details className="judge-panel judge-reports" open>
              <summary>
                <ClipboardList />
                Протоколы убитых
              </summary>
              <DeathReports game={game} send={sendGame} />
            </details>
          </div>
          <PlayerTable
            gameNumber={saved.number}
            game={game}
            timer={timer}
            timerActive={timer.remainingMs > 0 && !isExpired}
            nextSpeaker={nextSpeech?.id}
            onBestMove={(id, picks, done) =>
              sendGame({ type: 'bestMove', id, picks }, done)
            }
            send={send}
          />
          <div className="judge-right">
            <div className="judge-votes">
              <Voting game={game} send={send} />
            </div>
            <Nights game={game} send={send} />
          </div>
        </div>
        <section className="judge-panel judge-notes">
          <label htmlFor="judge-notes">
            <NotebookPen />
            Заметки судьи
          </label>
          <textarea
            id="judge-notes"
            key={game.notes}
            className="judge-field"
            placeholder="Заметки к игре"
            rows={4}
            maxLength={2000}
            defaultValue={game.notes}
            onBlur={(event) => {
              const notes = event.currentTarget.value
              if (notes !== game.notes) send({ type: 'notes', notes })
            }}
          />
        </section>
        <GameActions game={game} send={send} />
      </main>
      <AlertDialog.Root
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmation(null)
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="judge-backdrop" />
          <AlertDialog.Popup className="judge-dialog">
            <AlertDialog.Title>
              {copy
                ? 'Заменить рассадку?'
                : shuffle
                  ? 'Перемешать рассадку?'
                  : 'Выставить ещё одного игрока?'}
            </AlertDialog.Title>
            <AlertDialog.Description>
              {copy
                ? game.round
                  ? 'Игроки займут те же места, что за этим столом в прошлом туре.'
                  : 'Текущие ники и привязки профилей будут заменены рассадкой из предыдущей игры рейтинга.'
                : shuffle
                  ? 'В игре уже есть действия. Номера мест изменятся, а записи сохранятся за игроками.'
                  : 'Во время этой речи уже выставили кандидата.'}
            </AlertDialog.Description>
            <div className="judge-controls">
              <AlertDialog.Close className="judge-compact judge-secondary">
                Отмена
              </AlertDialog.Close>
              <AlertDialog.Close
                className="judge-compact judge-primary"
                onClick={() => {
                  if (confirmation) send({ ...confirmation, confirmed: true })
                }}
              >
                {copy ? 'Перенести' : shuffle ? 'Перемешать' : 'Выставить'}
              </AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}
