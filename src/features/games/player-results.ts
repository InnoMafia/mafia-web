import type { GameSummary } from './game-api'
const percent = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 1,
})
export const points = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
})
export const rate = (wins: number, total: number) =>
  total ? percent.format((100 * wins) / total) + '%' : '—'
export function playerResults(games: GameSummary[], id: string, days: number) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - days + 1)
  return games.flatMap((game) => {
    if (!game.outcome || game.excluded) return []
    if (
      days &&
      (!game.createdAt || !(Date.parse(game.createdAt) >= start.getTime()))
    )
      return []
    const player = game.players.find((p) => p.playerId === id)
    if (!player) return []
    const role = player.role === 'unassigned' ? 'civilian' : player.role
    const team =
      role === 'civilian' || role === 'sheriff' ? 'civilian' : 'mafia'
    const won = player.details
      ? player.details.victory > 0
      : game.outcome === team
    return [{ game, role, won, elo: player.elo, points: player.totalPoints }]
  })
}
