import { z } from 'zod'

export const selectableRoles = ['civilian', 'sheriff', 'mafia', 'don'] as const
export const roles = ['unassigned', ...selectableRoles] as const
export function isCivilian(role: Player['role']) {
  return role === 'civilian' || role === 'unassigned'
}

export const roleLabels = {
  unassigned: 'Мирный',
  civilian: 'Мирный',
  sheriff: 'Шериф',
  mafia: 'Мафия',
  don: 'Дон',
}
export const outcomes = ['civilian', 'mafia', 'draw'] as const
export const outcomeLabels = {
  civilian: 'Победа мирных',
  mafia: 'Победа мафии',
  draw: 'Ничья',
}
export const statusLabels = {
  alive: 'В игре',
  voted: 'Заголосован',
  killed: 'Убит',
  removed: 'Удалён',
}

const playerId = z.int().min(1).max(10)
const score = z.number().min(0).max(1.5)
const playerSchema = z.object({
  seat: playerId,
  profileId: z.string().optional(),
  alias: z.string().optional(),
  name: z.string().max(256),
  role: z.enum(roles),
  fouls: z.int().min(0).max(4),
  status: z.enum(['alive', 'voted', 'removed']),
  restoredThrough: z.int().min(-1).default(-1),
  techFouls: z.array(z.literal([0.3, 0.6])).max(2),
  bonus: score,
  penalty: score,
  technical: score,
  bestMove: z.array(playerId).max(3),
})
const voteSchema = z.object({
  candidate: playerId,
  count: z.int().min(0).max(10).nullable(),
  voters: z.array(playerId).nullable(),
})
const daySchema = z.object({
  stage: z.enum(['main', 'runoff', 'lift', 'done']),
  main: z.array(voteSchema).max(10),
  runoff: z.array(voteSchema).max(10),
  mainElectorate: z.array(playerId).nullable(),
  runoffElectorate: z.array(playerId).nullable(),
  tied: z.array(playerId),
  out: z.array(playerId),
  opener: playerId,
  morning: z.boolean(),
})
const nightSchema = z.object({
  shot: playerId.nullable(),
  don: playerId.nullable(),
  sheriff: playerId.nullable(),
})
const reportSchema = z.object({
  notes: z.string().default(''),
  player: playerId,
  black: z.array(playerId),
  red: z.array(playerId),
  sheriff: playerId.nullable(),
  manual: z.boolean(),
  dismissedNight: z.int().nonnegative().nullable(),
})
const electionSchema = z.object({
  day: daySchema,
  round: z.enum(['main', 'runoff']),
  votes: z.array(voteSchema),
  electorate: z.array(playerId),
})
export const gameSchema = z.object({
  eventId: z.string().optional(),
  activityStarted: z.boolean().default(false),
  round: z.number().optional(),
  table: z.number().optional(),
  players: z
    .array(playerSchema)
    .length(10)
    .refine((players) => new Set(players.map((p) => p.seat)).size === 10),
  days: z.array(daySchema).min(1),
  nights: z.array(nightSchema).min(1),
  reports: z.array(reportSchema),
  bestMoveOrder: z.array(playerId).max(2),
  review: z.object({ index: z.int().nonnegative(), day: daySchema }).nullable(),
  notes: z.string().max(2000),
  outcome: z.enum(outcomes).nullable(),
  hideRoles: z.boolean(),
  namedVoting: z.boolean(),
  playerViews: z.record(
    z.string(),
    z.object({
      status: z.enum(['alive', 'voted', 'killed', 'removed']),
      shotNight: z.int(),
      technical: z.number(),
    }),
  ),
  visibleReports: z.array(reportSchema),
  election: electionSchema,
  currentElection: electionSchema,
  shootingChecks: z.array(z.object({ don: z.string(), sheriff: z.string() })),
})

export type Player = z.infer<typeof playerSchema>
export type Vote = z.infer<typeof voteSchema>
export type Day = z.infer<typeof daySchema>
export type Night = z.infer<typeof nightSchema>
export type Report = z.infer<typeof reportSchema>
export type Game = z.infer<typeof gameSchema>
export type Outcome = Game['outcome']

export function currentDay(game: Game) {
  return game.days[game.days.length - 1]
}

export function placeOf(game: Game, id: number) {
  return game.players.findIndex((player) => player.seat === id) + 1
}

export function playerLabel(game: Game, id: number) {
  const player = game.players.find((entry) => entry.seat === id)
  const number = '№' + placeOf(game, id)
  return player?.name ? number + ' · ' + player.name : number
}
