import { Button } from '@/components/ui/button'
import { Check, X, Plus, Minus, Moon, Vote } from 'lucide-react'
import { Fragment, useState } from 'react'
import type { SendAction } from './game'
import {
  currentDay,
  placeOf,
  playerLabel,
  roleLabels,
  selectableRoles,
  statusLabels,
  type Game,
  type Player,
} from './game-state'

import { RoleIcon } from './role-icon'
import { PlayerPicker } from './player-picker'
import type { Timer } from './local-timer'
import { PlayerNameField, SeatingControls } from './seating'

const exitIcons = { killed: Moon, voted: Vote, removed: X }

type ScoreField = 'bonus' | 'penalty' | 'technical'

const scoreLabels: Record<ScoreField, string> = {
  bonus: 'Допы',
  penalty: 'Минус',
  technical: 'Тех. минус',
}

function ExtraTimeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2h5m-2.5 0v3M17 7l1.5-1.5M18.5 13a8 8 0 1 0-8 8M10.5 9v4l2 1" />
      <path d="M18 15v7m-3.5-3.5h7" strokeWidth="2.5" />
    </svg>
  )
}

function decimal(value: number) {
  return value.toFixed(2).replace('.', ',')
}

function ScoreInput({
  player,
  field,
  place,
  send,
}: {
  player: Player
  field: ScoreField
  place: number
  send: SendAction
}) {
  const value = player[field]
  return (
    <input
      key={value}
      className="judge-field judge-score"
      data-score={field}
      aria-label={scoreLabels[field] + ', игрок ' + place}
      defaultValue={value ? decimal(value) : ''}
      placeholder="0,00"
      inputMode="decimal"
      list="judge-score-values"
      disabled={!player.name}
      onInput={(event) => event.currentTarget.setCustomValidity('')}
      onBlur={(event) => {
        const input = event.currentTarget
        const next = Number(input.value.trim().replace(',', '.'))
        if (!Number.isFinite(next) || next < 0 || next > 1.5) {
          input.setCustomValidity('Введите число от 0 до 1,5')
          input.reportValidity()
          return
        }
        input.value = next ? decimal(next) : ''
        send({ type: 'score', id: player.seat, field, value: next })
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        const fields = Array.from(
          event.currentTarget
            .closest('table')
            ?.querySelectorAll<HTMLInputElement>(
              'input.judge-score:not(:disabled)',
            ) ?? [],
        ).filter((input) =>
          input
            .getAttribute('aria-label')
            ?.startsWith(scoreLabels[field] + ','),
        )
        const next = fields[fields.indexOf(event.currentTarget) + 1]
        if (next) {
          next.focus()
          next.select()
        } else event.currentTarget.blur()
      }}
    />
  )
}

function TechnicalScore({
  player,
  place,
  technical,
  send,
}: {
  player: Player
  place: number
  technical: number
  send: SendAction
}) {
  return (
    <div className="judge-tech">
      {player.techFouls.length > 0 ? (
        <output aria-label={'Тех. минус, игрок ' + place}>
          −{decimal(technical)}
        </output>
      ) : (
        <ScoreInput
          player={player}
          place={place}
          field="technical"
          send={send}
        />
      )}
      {([0.3, 0.6] as const).map((value) => {
        const count = player.techFouls.filter((entry) => entry === value).length
        const label =
          (value === 0.3 ? 'малый' : 'большой') + ' техфол, игрок ' + place
        return (
          <div key={value} className="judge-stepper">
            <Button
              className="judge-icon-button"
              disabled={!player.name || player.techFouls.length >= 2}
              aria-label={'Начислить ' + label}
              onClick={() => send({ type: 'techFoul', id: player.seat, value })}
            >
              <Plus aria-hidden="true" />
            </Button>
            <span title={label}>
              {value === 0.3 ? 'М' : 'Б'} {count}
            </span>
            <Button
              className="judge-icon-button"
              disabled={!count}
              aria-label={'Снять ' + label}
              onClick={() =>
                send({ type: 'undoTechFoul', id: player.seat, value })
              }
            >
              <Minus aria-hidden="true" />
            </Button>
          </div>
        )
      })}
    </div>
  )
}

export function PlayerTable({
  gameNumber,
  game,
  timer,
  timerActive,
  nextSpeaker,
  onBestMove,
  send,
}: {
  gameNumber: number
  game: Game
  timer: Timer
  timerActive: boolean
  nextSpeaker?: number
  onBestMove: (
    id: number,
    picks: number[],
    done: (accepted: boolean) => void,
  ) => void
  send: SendAction
}) {
  const [mode, setMode] = useState<'game' | 'points'>('game')
  const [bestMoveOwner, setBestMoveOwner] = useState<number | null>(null)
  const day = currentDay(game)
  const nominations =
    day.stage === 'lift'
      ? day.tied
      : day[day.stage === 'runoff' ? 'runoff' : 'main'].map(
          (vote) => vote.candidate,
        )

  return (
    <section
      className="judge-panel judge-table-panel"
      aria-label="Игровой стол"
    >
      <div className="judge-panel-header">
        <span className="judge-muted">
          Открывает {playerLabel(game, day.opener)}
        </span>
        <SeatingControls game={game} gameNumber={gameNumber} send={send} />
        <div
          className="judge-mode judge-controls"
          role="group"
          aria-label="Колонки стола"
        >
          <Button
            className="judge-compact judge-secondary"
            aria-pressed={mode === 'game'}
            onClick={() => setMode('game')}
          >
            Игра
          </Button>
          <Button
            className="judge-compact judge-secondary"
            aria-pressed={mode === 'points'}
            onClick={() => setMode('points')}
          >
            Баллы
          </Button>
        </div>
      </div>
      <datalist id="judge-score-values">
        {Array.from({ length: 15 }, (_, index) => (
          <option key={index} value={decimal((index + 1) / 10)} />
        ))}
      </datalist>
      <div className="judge-table-wrap">
        <table className="judge-table" data-mode={mode}>
          <thead>
            <tr>
              <th scope="col">№</th>
              <th scope="col">Игрок</th>
              <th className="judge-game-column" scope="col">
                Фолы
              </th>
              <th className="judge-game-column" scope="col">
                ЛХ
              </th>
              {!game.hideRoles && (
                <th className="judge-game-column" scope="col">
                  Роль
                </th>
              )}
              <th
                className="judge-score-column"
                scope="col"
                data-score="bonus"
                title={scoreLabels.bonus}
                aria-label={scoreLabels.bonus}
              >
                <Plus
                  size={18}
                  strokeWidth={3.5}
                  className="mx-auto"
                  aria-hidden="true"
                />
              </th>
              <th
                className="judge-score-column"
                scope="col"
                data-score="penalty"
                title={scoreLabels.penalty}
                aria-label={scoreLabels.penalty}
              >
                <Minus
                  size={18}
                  strokeWidth={3.5}
                  className="mx-auto"
                  aria-hidden="true"
                />
              </th>
              <th
                className="judge-score-column"
                scope="col"
                data-score="technical"
              >
                Тех. минус
              </th>
              <th scope="col">
                <span className="sr-only">Удаление</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {game.players.map((player, index) => {
              const id = player.seat
              const place = index + 1
              const { status, shotNight, technical } = game.playerViews[id]
              const ExitIcon = status === 'alive' ? null : exitIcons[status]
              const exitReason =
                status === 'alive'
                  ? undefined
                  : status === 'killed'
                    ? statusLabels.killed + ' · ночь ' + (shotNight + 1)
                    : statusLabels[status]
              const manuallyRemoved = player.status === 'removed'
              const speaking = timer.speaker === id && timerActive
              const nominated = nominations.includes(id)
              const colspan = game.hideRoles ? 8 : 9
              return (
                <Fragment key={id}>
                  <tr
                    data-out={status !== 'alive'}
                    data-speaking={speaking}
                    data-current={
                      speaking ||
                      (status === 'alive' &&
                        (!timerActive || timer.speaker === null) &&
                        nextSpeaker === id)
                    }
                  >
                    <th
                      scope="row"
                      className="judge-seat-number"
                      data-opener={day.opener === id}
                    >
                      <span className="judge-seat-badge">
                        <Button
                          aria-label={'Выставить игрока ' + place}
                          aria-description={exitReason}
                          title={
                            nominated
                              ? 'Снять с голосования'
                              : (exitReason ?? 'Выставить на голосование')
                          }
                          aria-pressed={nominated}
                          disabled={
                            !player.name ||
                            (status !== 'alive' && !nominated) ||
                            day.stage !== 'main' ||
                            Boolean(game.review)
                          }
                          onClick={() => send({ type: 'nominate', id })}
                        >
                          {place}
                          {nominated && (
                            <Check
                              aria-hidden="true"
                              size={16}
                              strokeWidth={3}
                            />
                          )}
                        </Button>
                        {ExitIcon && (
                          <span
                            className="judge-exit-icon"
                            data-status={status}
                            title={exitReason}
                            aria-hidden="true"
                          >
                            <ExitIcon size={14} strokeWidth={2.5} />
                          </span>
                        )}
                      </span>
                    </th>
                    <td className="judge-player-cell">
                      <div className="judge-player">
                        <PlayerNameField
                          key={[
                            player.seat,
                            player.name,
                            player.profileId,
                          ].join(':')}
                          locked={!!game.round}
                          players={game.players}
                          exitReason={exitReason}
                          player={player}
                          place={place}
                          send={send}
                        />
                        <div className="judge-controls judge-speech-options">
                          {([60, 30] as const).map((duration) => (
                            <Button
                              key={duration}
                              className="judge-compact judge-secondary"
                              disabled={!player.name}
                              aria-label={
                                'Речь ' + duration + ' секунд, игрок ' + place
                              }
                              aria-pressed={
                                speaking && timer.duration === duration
                              }
                              onClick={() =>
                                send({ type: 'speech', id, duration })
                              }
                            >
                              {duration} с
                            </Button>
                          ))}
                          <Button
                            className="judge-compact judge-secondary judge-extra-time"
                            title="Дополнительное время (+30 секунд, +2 фола)"
                            disabled={
                              !speaking || player.fouls >= 2 || timer.extra
                            }
                            aria-label={
                              'Дополнительные 30 секунд и два фола, игрок ' +
                              place
                            }
                            onClick={() => send({ type: 'extraSpeech', id })}
                          >
                            <ExtraTimeIcon />
                          </Button>
                        </div>
                      </div>
                    </td>
                    <td className="judge-game-column">
                      <div className="judge-stepper">
                        <Button
                          className="judge-icon-button"
                          disabled={!player.name || player.fouls >= 4}
                          aria-label={'Фол, игрок ' + place}
                          onClick={() => send({ type: 'foul', id, delta: 1 })}
                        >
                          <Plus aria-hidden="true" />
                        </Button>
                        <span
                          data-warning={player.fouls >= 3}
                          aria-label={'Фолы игрока ' + place}
                        >
                          {player.fouls}
                        </span>
                        <Button
                          className="judge-icon-button"
                          disabled={!player.fouls}
                          aria-label={'Снять фол, игрок ' + place}
                          onClick={() => send({ type: 'foul', id, delta: -1 })}
                        >
                          <Minus aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                    <td className="judge-game-column">
                      <Button
                        className="judge-compact judge-secondary"
                        disabled={
                          !player.name ||
                          (!player.bestMove.length &&
                            game.bestMoveOrder.length === 2)
                        }
                        aria-label={'Лучший ход, игрок ' + place}
                        aria-expanded={bestMoveOwner === id}
                        onClick={() =>
                          setBestMoveOwner(bestMoveOwner === id ? null : id)
                        }
                      >
                        {player.bestMove
                          .map((pick) => placeOf(game, pick))
                          .join(' · ') || 'ЛХ'}
                      </Button>
                    </td>
                    {!game.hideRoles && (
                      <td className="judge-game-column">
                        <div className="judge-role-field">
                          <select
                            className="judge-role"
                            title={roleLabels[player.role]}
                            disabled={!player.name}
                            aria-label={'Роль игрока ' + place}
                            value={
                              player.role === 'unassigned'
                                ? 'civilian'
                                : player.role
                            }
                            onChange={(event) =>
                              send({
                                type: 'role',
                                id,
                                role: event.currentTarget
                                  .value as Player['role'],
                              })
                            }
                          >
                            {selectableRoles.map((role) => (
                              <option key={role} value={role}>
                                {roleLabels[role]}
                              </option>
                            ))}
                          </select>
                          <RoleIcon role={player.role} />
                        </div>
                      </td>
                    )}
                    <td className="judge-score-column">
                      <ScoreInput
                        player={player}
                        place={place}
                        field="bonus"
                        send={send}
                      />
                    </td>
                    <td className="judge-score-column">
                      <ScoreInput
                        player={player}
                        place={place}
                        field="penalty"
                        send={send}
                      />
                    </td>
                    <td className="judge-score-column">
                      <TechnicalScore
                        player={player}
                        place={place}
                        technical={technical}
                        send={send}
                      />
                    </td>
                    <td>
                      <Button
                        className="judge-icon-button judge-remove-player"
                        aria-label={'Удалить игрока ' + place}
                        aria-pressed={manuallyRemoved}
                        title={
                          manuallyRemoved
                            ? 'Отменить удаление'
                            : 'Удалить игрока'
                        }
                        disabled={
                          !manuallyRemoved &&
                          (!player.name.trim() || status !== 'alive')
                        }
                        onClick={() => send({ type: 'toggleRemoval', id })}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                  {bestMoveOwner === id && (
                    <tr className="judge-expanded-row">
                      <td colSpan={colspan}>
                        <PlayerPicker
                          game={game}
                          chosen={player.bestMove}
                          limit={3}
                          label="Лучший ход"
                          onChange={(picks, done) =>
                            onBestMove(id, picks, done)
                          }
                          onClose={() => setBestMoveOwner(null)}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
