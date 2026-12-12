import type { BestMove, GameState, Player, RoundData, TimerState, VotingState } from './types';

export const PLAYERS_COUNT = 10;
export const STORAGE_KEY = 'mafia-host-console:v1';

export const createPlayer = (id: number): Player => ({
  id,
  nick: '',
  role: 'none',
  roleAuto: false,
  fouls: 0,
  points: 0,
  dm: 0,
  isKilled: false,
  isVotedOut: false,
  isRemoved: false,
  inVoting: false,
});

export const createVoting = (): VotingState => ({
  stage: 'main',
  revoteCandidates: [],
  revoteVotes: {},
  aliveAtTie: null,
  result: null,
});

export const createRound = (): RoundData => ({ candidates: [], votes: {}, voting: createVoting(), nights: [] });

export const createTimer = (duration: 60 | 30 | 20 = 60): TimerState => ({
  duration,
  remaining: duration,
  isRunning: false,
  endsAt: null,
  endedCount: 0,
});

export function createInitialState(): GameState {
  return {
    version: 1,
    players: Array.from({ length: PLAYERS_COUNT }, (_, i) => createPlayer(i + 1)),
    rolesHidden: false,
    currentRound: 1,
    currentPlayerIndex: 0,
    roundStarters: { 1: 0 },
    rounds: { 1: createRound() },
    nightCounter: 1,
    nightDraft: { shotId: null, donCheckId: null, sheriffCheckId: null },
    protocol: [],
    protocolRecorderId: null,
    opinion: '',
    bestMoves: {},
    timer: createTimer(),
  };
}

/**
 * Проверяет сохранённое состояние и дополняет недостающие поля значениями
 * по умолчанию (в том числе из старых версий пульта). Возвращает null, если данные непригодны.
 */
export function hydrateState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<GameState> & { bestMove?: Omit<BestMove, 'reason'> | null };
  if (s.version !== 1 || !Array.isArray(s.players) || s.players.length !== PLAYERS_COUNT) return null;

  const base = createInitialState();
  const { bestMove: legacyBestMove, ...rest } = s;

  // Старый формат ЛХ (одна запись) → новый (по игрокам).
  const bestMoves: Record<number, BestMove> =
    s.bestMoves && typeof s.bestMoves === 'object'
      ? s.bestMoves
      : legacyBestMove
        ? { [legacyBestMove.playerId]: { ...legacyBestMove, reason: 'pu' } }
        : {};

  return {
    ...base,
    ...rest,
    players: s.players.map((p, i) => ({ ...createPlayer(i + 1), ...p })),
    rounds:
      s.rounds && typeof s.rounds === 'object'
        ? Object.fromEntries(
            Object.entries(s.rounds).map(([k, r]) => [
              k,
              { ...createRound(), ...r, voting: { ...createVoting(), ...(r as Partial<RoundData>).voting } },
            ]),
          )
        : base.rounds,
    roundStarters: s.roundStarters ?? base.roundStarters,
    nightDraft: { ...base.nightDraft, ...s.nightDraft },
    timer: { ...base.timer, ...s.timer },
    protocol: Array.isArray(s.protocol) ? s.protocol : [],
    bestMoves,
  } as GameState;
}
