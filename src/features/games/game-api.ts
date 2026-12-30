import createClient from 'openapi-fetch'
import { z } from 'zod'
import type { components, paths } from '@/lib/games-api.gen'
import type { GameAction } from '../judge/game'
import { gameSchema, outcomes, roles, type Game } from '../judge/game-state'

export const client = createClient<paths>()
const gameRecordSchema = z.object({
  id: z.string(),
  number: z.int(),
  revision: z.int(),
  state: gameSchema,
})
const summarySchema = z.object({
  eloExclusion: z.string().optional(),
  ciEnabled: z.boolean().default(false),
  archived: z.boolean().default(false),
  eventName: z.string().default(''),
  clubName: z.string().default(''),
  canEdit: z.boolean().default(false),
  canAnnul: z.boolean().default(false),
  annulReason: z.string().default(''),
  createdAt: z.string().optional(),
  revision: z.int().default(1),
  excluded: z.boolean().default(false),
  eventId: z.string().default(''),
  round: z.number().default(0),
  table: z.number().default(0),
  id: z.string(),
  number: z.int(),
  outcome: z
    .union([z.enum(outcomes), z.literal('')])
    .optional()
    .transform((value) => value || undefined),
  players: z
    .array(
      z.object({
        place: z.int(),
        alias: z.string().default(''),
        playerId: z.string().default(''),
        name: z.string(),
        role: z.enum(roles),
        elo: z
          .object({
            after: z.int(),
            delta: z.int().default(0),
            team: z.int().default(0),
            individual: z.int().default(0),
          })
          .nullish(),
        totalPoints: z.number().default(0),
        bonus: z.number().default(0),
        details: z
          .object({
            victory: z.number().default(0),
            ci: z.number().default(0),
            bestMove: z.number().default(0),
            penalty: z.number().default(0),
            technical: z.number().default(0),
          })
          .optional(),
      }),
    )
    .default([]),
})

export type SavedGame = Pick<
  z.infer<typeof gameRecordSchema>,
  'id' | 'number' | 'revision'
> & { game: Game }
export type GameSummary = z.infer<typeof summarySchema>

export class GameApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: number,
    readonly detail?: string,
  ) {
    super('Game API request failed')
  }
}

function parseGame(input: unknown): SavedGame {
  const { id, number, revision, state } = gameRecordSchema.parse(input)
  return { id, number, revision, game: state }
}

export function judgePath(id: string) {
  return '/judge/' + encodeURIComponent(id)
}

export async function listSavedGames(
  signal?: AbortSignal,
): Promise<GameSummary[]> {
  const { data, error, response } = await client.GET('/api/v1/games', {
    signal,
  })
  if (!data) throw new GameApiError(response.status, error?.code)
  return z.array(summarySchema).parse(data.games ?? [])
}

export async function createSavedGame(eventId: string): Promise<SavedGame> {
  const { data, error, response } = await client.POST('/api/v1/games', {
    body: { eventId },
  })
  if (!data) throw new GameApiError(response.status, error?.code)
  return parseGame(data.game)
}

export async function readSavedGame(
  id: string,
  signal?: AbortSignal,
): Promise<SavedGame> {
  const { data, error, response } = await client.GET('/api/v1/games/{id}', {
    params: { path: { id } },
    signal,
  })
  if (!data) throw new GameApiError(response.status, error?.code)
  return parseGame(data.game)
}

export async function deleteSavedGame(id: string): Promise<void> {
  const { response, error } = await client.DELETE('/api/v1/games/{id}', {
    params: { path: { id } },
  })
  if (!response.ok && response.status !== 404)
    throw new GameApiError(response.status, error?.code)
}

export async function applyGameAction(
  saved: SavedGame,
  command: GameAction,
): Promise<SavedGame> {
  const { data, error, response } = await client.POST(
    '/api/v1/games/{id}/commands',
    {
      params: { path: { id: saved.id } },
      body: { revision: saved.revision, command: gameCommand(command) },
      keepalive: true,
    },
  )
  if (!data)
    throw new GameApiError(response.status, error?.code, error?.message)
  return parseGame(data.game)
}

function gameCommand(
  action: GameAction,
): components['schemas']['mafia.game.v1.GameCommand'] {
  if ('value' in action) {
    const { value, ...command } = action
    return {
      ...command,
      numberValue: typeof value === 'number' ? value : undefined,
      boolValue: typeof value === 'boolean' ? value : undefined,
      textValue: typeof value === 'string' ? value : undefined,
    }
  }
  if (action.type === 'night') return { ...action, id: action.id ?? undefined }
  if (action.type === 'voteVoter')
    return { ...action, voter: action.voter ?? undefined }
  return action
}
