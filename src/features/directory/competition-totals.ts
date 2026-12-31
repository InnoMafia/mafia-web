import type { GameSummary } from '../games/game-api'
import type { selectableRoles } from '../judge/game-state'

type Role = (typeof selectableRoles)[number]
export type Award = Role | 'mvp'
export type Breakdown = {
  bonus: number
  penalties: number
  bestMove: number
  ci: number
  cents: Partial<Record<Award, number>>
}

export function playerTotals(games: GameSummary[]) {
  const totals = new Map<string, Breakdown>()
  for (const game of games) {
    if (!game.outcome || game.excluded) continue
    for (const { playerId, role, bonus, details } of game.players) {
      if (!playerId) continue
      const t: Breakdown = totals.get(playerId) ?? {
        bonus: 0,
        penalties: 0,
        bestMove: 0,
        ci: 0,
        cents: {},
      }
      const penalties = (details?.penalty ?? 0) + (details?.technical ?? 0)
      const bestMove = details?.bestMove ?? 0
      t.bonus += bonus
      t.penalties += penalties
      t.bestMove += bestMove
      t.ci += details?.ci ?? 0
      // Match the additional points used for ranking, before any stage factor.
      const extra = Math.round((bonus + bestMove - penalties) * 100)
      const card = role === 'unassigned' ? 'civilian' : role
      t.cents.mvp = (t.cents.mvp ?? 0) + extra
      t.cents[card] = (t.cents[card] ?? 0) + extra
      totals.set(playerId, t)
    }
  }
  return totals
}

type Rank = { playerId: string; rank: number }
export function awardLeaders(
  standings: Rank[],
  totals: Map<string, Breakdown>,
) {
  const leaders = new Map<Award, Rank & { score: number }>()
  for (const row of standings) {
    const points = totals.get(row.playerId)?.cents
    if (!points) continue
    for (const award of Object.keys(points) as Award[]) {
      const score = points[award]
      if (score === undefined) continue
      const leader = leaders.get(award)
      if (
        !leader ||
        score > leader.score ||
        (score === leader.score && row.rank < leader.rank)
      ) {
        leaders.set(award, { playerId: row.playerId, rank: row.rank, score })
      }
    }
  }
  return leaders
}
