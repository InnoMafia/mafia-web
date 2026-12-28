import { client } from '../games/game-api'
import { useCallback, useEffect, useRef, useState } from 'react'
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
    farewellSpeakers: speakers.default([]),
    farewell: z.boolean().default(false),
  })
  .transform(({ lastSpeaker, mainSpeakers, ...timer }) => ({
    ...timer,
    mainSpeakers: mainSpeakers ?? (lastSpeaker == null ? [] : [lastSpeaker]),
  }))

export type Timer = z.infer<typeof timerSchema>
type NextSpeech = Extract<TimerAction, { type: 'speech' }> & {
  farewell?: true
}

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
    farewellSpeakers: [],
    farewell: false,
  }
}

export function resetDayTimer(timer: Timer): Timer {
  return {
    ...newTimer(),
    shortSpeakers: timer.shortSpeakers,
    farewellSpeakers: timer.farewellSpeakers,
  }
}

function farewellCandidates(game: Game) {
  const previous = game.days.at(-2)
  const voted = (previous?.out ?? []).filter(
    (id) => game.playerViews[id]?.status === 'voted',
  )
  const killed = game.nights
    .map((night) => night.shot)
    .filter((shot) => shot !== null)
    .at(-1)
  // Nights can be skipped. A player already out at the previous vote
  // cannot be the victim of the night that followed it.
  const currentShot =
    killed != null &&
    game.playerViews[killed]?.status === 'killed' &&
    (!previous?.mainElectorate || previous.mainElectorate.includes(killed))
  const order = currentShot ? [...voted, killed] : voted
  return order.filter((id) =>
    game.players.some((player) => player.seat === id && player.name.trim()),
  )
}

export function rememberSpeech(
  timer: Timer,
  game: Game,
  { id, duration }: NextSpeech,
): Timer {
  if (game.outcome || game.review) return timer
  if (duration === 60 && farewellCandidates(game).includes(id)) {
    return {
      ...timer,
      farewell: true,
      farewellSpeakers: timer.farewellSpeakers.includes(id)
        ? timer.farewellSpeakers
        : [...timer.farewellSpeakers, id],
    }
  }
  if (game.playerViews[id]?.status !== 'alive') return timer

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

  const leaving = farewellCandidates(game).find(
    (id) => !timer.farewellSpeakers.includes(id),
  )
  if (leaving !== undefined)
    return { type: 'speech', id: leaving, duration: 60, farewell: true }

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
    timer.remainingMs === 0
  )
    return false

  if (timer.farewell) return true
  if (timer.speechDay !== game.days.length) return false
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
        farewell: false,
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
  // Synchronise transitions only. The judge clock runs even during an outage.
  const deliveries = useRef(Promise.resolve())
  useEffect(() => {
    let obsolete = false
    let retry: number | undefined
    const sync = () => {
      deliveries.current = deliveries.current.then(async () => {
        if (obsolete) return
        try {
          const result = await client.POST('/api/v1/games/{id}/clock', {
            params: { path: { id: gameId } },
            body: {
              speaker: timer.speaker ?? 0,
              remainingMs: Math.round(remainingTime(timer, Date.now())),
              running: timer.deadline !== null,
            },
            signal: AbortSignal.timeout(3000),
          })
          if (result.response.status < 500) return
        } catch {
          /* retry latest transition only */
        }
        if (!obsolete) retry = window.setTimeout(sync, 1500)
      })
    }
    sync()
    return () => {
      obsolete = true
      window.clearTimeout(retry)
    }
  }, [gameId, timer])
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
