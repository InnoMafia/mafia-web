import type { GameState } from '../state/types';
import { firstShotId } from '../state/voting';
import type { GameRecord, GamePlayerRecord, Winner } from './types';

/** Собирает запись завершённой игры из состояния пульта. */
export function buildGameRecord(
  state: GameState,
  meta: { id: string; tournamentId: string; tour: number; judge: string; date: number; winner: Winner },
): Omit<GameRecord, 'number'> {
  const pu = firstShotId(state.rounds);
  const players: GamePlayerRecord[] = state.players.map((p) => {
    const bm = state.bestMoves[p.id];
    return {
      seat: p.id,
      nick: p.nick.trim() || `Игрок ${p.id}`,
      role: p.role,
      extra: p.points,
      lh: bm?.bonus ?? 0,
      minus: p.dm,
      fouls: p.fouls,
      isFirstKilled: pu === p.id,
      lhReason: bm?.reason ?? null,
      lhBlacks: bm?.blackCount ?? 0,
      out: p.isRemoved ? 'removed' : p.isKilled ? 'killed' : p.isVotedOut ? 'voted' : null,
    };
  });
  return {
    ...meta,
    players,
    rounds: state.rounds,
    protocol: state.protocol,
    opinion: state.opinion,
  };
}
