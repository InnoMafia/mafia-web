import { useCallback, useRef, useState } from 'react'
import { z } from 'zod'
import type { TimerAction } from './game'
import { currentDay, type Game } from './game-state'

const speakerId = z.int().min(1).max(10)
const speakers = z.array(speakerId).max(10)
const timerSchema = z
  .object({
    speaker: speakerId.nullable(),
    speechId: z.string().nullable(),
    mode: z.enum(['speech', 'countdown']),
    duration: z.int().min(10).max(60),
    remainingMs: z.number().min(0).max(90_000),
    deadline: z.number().nonnegative().nullable(),
    extra: z.boolean(),
    speechDay: z.int().positive().nullable().default(null),
    lastSpeaker: speakerId.nullish(),
    mainSpeakers: speakers.optional(),
    runoff: z
      .object({ candidates: z.string(), speakers })
      .nullable()
      .default(null),
    shortSpeakers: speakers.default([]),
  })
  .transform(({ lastSpeaker, mainSpeakers, ...timer }) => ({
    ...timer,
    mainSpeakers: mainSpeakers ?? (lastSpeaker == null ? [] : [lastSpeaker]),
  }))

export type Timer = z.infer<typeof timerSchema>
export type NextSpeech = Extract<TimerAction, { type: 'speech' }>

function newTimer(): Timer {
  return {
    speaker: null,
    speechId: null,
    mode: 'speech',
    duration: 60,
    remainingMs: 60_000,
    deadline: null,
    extra: false,
    speechDay: null,
    mainSpeakers: [],
    runoff: null,
    shortSpeakers: [],
  }
}

export function resetDayTimer(timer: Timer): Timer {
  return { ...newTimer(), shortSpeakers: timer.shortSpeakers }
}

export function rememberSpeech(
  timer: Timer,
  game: Game,
  { id, duration }: NextSpeech,
): Timer {
  if (game.outcome || game.review || game.playerViews[id]?.status !== 'alive')
    return timer

  const day = currentDay(game)
  const speechDay = game.days.length
  const sameDay = timer.speechDay === speechDay
  const mainSpeakers = sameDay ? timer.mainSpeakers : []
  if (day.stage === 'runoff') {
    if (duration !== 30 || !day.runoff.some((vote) => vote.candidate === id))
      return timer
    const candidates = day.runoff.map((vote) => vote.candidate).join(',')
    const spoken =
      sameDay && timer.runoff?.candidates === candidates
        ? timer.runoff.speakers
        : []
    if (spoken.includes(id)) return timer
    return {
      ...timer,
      speechDay,
      mainSpeakers,
      runoff: { candidates, speakers: [...spoken, id] },
    }
  }
  if (day.stage !== 'main') return timer

  return {
    ...timer,
    speechDay,
    mainSpeakers: [...mainSpeakers.filter((speaker) => speaker !== id), id],
    runoff: sameDay ? timer.runoff : null,
    shortSpeakers:
      duration === 30 && !timer.shortSpeakers.includes(id)
        ? [...timer.shortSpeakers, id]
        : timer.shortSpeakers,
  }
}

export function findNextSpeech(game: Game, timer: Timer): NextSpeech | null {
  const day = currentDay(game)
  if (game.outcome || game.review) return null

  const sameDay = timer.speechDay === game.days.length
  if (day.stage === 'runoff') {
    const candidates = day.runoff.map((vote) => vote.candidate)
    const spoken =
      sameDay && timer.runoff?.candidates === candidates.join(',')
        ? timer.runoff.speakers
        : []
    const id = candidates.find(
      (candidate) =>
        !spoken.includes(candidate) &&
        game.playerViews[candidate]?.status === 'alive',
    )
    return id === undefined ? null : { type: 'speech', id, duration: 30 }
  }
  if (day.stage !== 'main') return null

  const spoken = sameDay ? timer.mainSpeakers : []
  const lastSpeaker = spoken.at(-1)
  const anchor = lastSpeaker ?? day.opener
  const index = game.players.findIndex((player) => player.seat === anchor)
  const start = index + (lastSpeaker === undefined ? 0 : 1)
  const ordered = [
    ...game.players.slice(start),
    ...game.players.slice(0, start),
  ]
  const player = ordered.find(
    ({ name, seat }) =>
      !spoken.includes(seat) &&
      name.trim() &&
      game.playerViews[seat]?.status === 'alive',
  )
  if (!player) return null

  return {
    type: 'speech',
    id: player.seat,
    duration:
      player.fouls === 3 && !timer.shortSpeakers.includes(player.seat)
        ? 30
        : 60,
  }
}

export function canStopRoundSpeech(game: Game, timer: Timer) {
  if (
    game.outcome ||
    game.review ||
    timer.speaker === null ||
    timer.speechDay !== game.days.length ||
    timer.remainingMs === 0
  )
    return false

  const day = currentDay(game)
  if (day.stage === 'main') return timer.mainSpeakers.at(-1) === timer.speaker
  return (
    day.stage === 'runoff' &&
    timer.duration === 30 &&
    timer.runoff?.candidates ===
      day.runoff.map((vote) => vote.candidate).join(',') &&
    timer.runoff.speakers.at(-1) === timer.speaker
  )
}

export function remainingTime(timer: Timer, at: number) {
  return timer.deadline === null
    ? timer.remainingMs
    : Math.min(timer.remainingMs, Math.max(0, timer.deadline - at))
}

export function updateTimer(
  timer: Timer,
  action: Exclude<TimerAction, { type: 'extraSpeech' }>,
  at: number,
): Timer {
  const left = remainingTime(timer, at)
  switch (action.type) {
    case 'speech':
    case 'countdown': {
      const duration = action.duration
      return {
        ...timer,
        mode: action.type,
        speaker: action.type === 'speech' ? action.id : null,
        speechId:
          action.type === 'speech'
            ? crypto.getRandomValues(new Uint32Array(4)).join('-')
            : null,
        duration,
        remainingMs: duration * 1000,
        deadline: at + duration * 1000,
        extra: false,
      }
    }
    case 'start':
      return left > 0 && timer.deadline === null
        ? { ...timer, deadline: at + left }
        : timer
    case 'pause':
      return { ...timer, remainingMs: left, deadline: null }
    case 'restart':
      return {
        ...timer,
        remainingMs: timer.duration * 1000,
        deadline: at + timer.duration * 1000,
      }
    case 'stop':
      return { ...timer, remainingMs: 0, deadline: null }
  }
}

function readTimer(key: string) {
  try {
    const raw = sessionStorage.getItem(key)
    const result = raw === null ? null : timerSchema.safeParse(JSON.parse(raw))
    if (result?.success) return result.data
  } catch {
    // The timer remains available when session storage is disabled.
  }
  return newTimer()
}

export function useLocalTimer(gameId: string) {
  const key = 'innomafia.timer.v1:' + gameId
  const [timer, setTimer] = useState(() => readTimer(key))
  const current = useRef(timer)
  const replaceTimer = useCallback(
    (next: Timer) => {
      current.current = next
      setTimer(next)
      try {
        sessionStorage.setItem(key, JSON.stringify(next))
      } catch {
        // The in-memory timer is still usable.
      }
    },
    [key],
  )
  return { timer, current, replaceTimer }
}
