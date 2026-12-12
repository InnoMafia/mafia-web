import type { Action } from './actions';
import type { GameState, Player, RoundData, VotingResult } from './types';
import { createInitialState, createRound, createVoting, PLAYERS_COUNT } from './initialState';
import { ROLE_LIMITS } from './roles';
import {
  aliveCount, BEST_MOVE_BONUS, bestMoveCandidates, fillVotes, firstShotId, isBlackRole, isPlayerOut, isRedRole,
  leaders, maxVotesFor, PENALTY_AT, raiseAllowed, SPLIT_PENALTY, splitCheck,
} from './voting';

/* ------------------------------------------------------------------ */
/* Вспомогательные функции                                             */
/* ------------------------------------------------------------------ */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Ограничивает значение диапазоном и округляет до десятых (баллы, минус). */
const clampTenth = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.round(clamp(v, min, max) * 10) / 10 : min;

const clampInt = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.round(clamp(v, min, max)) : min;

/** Допы от судьи (п. 8.4.3–8.4.4). */
export const POINTS_MIN = -2;
export const POINTS_MAX = 2;
/** Минус: технические фолы, удаления, ППК, штраф за деление. */
export const DM_MAX = 3;
/** С 3 фолами — половина минуты (п. 6.4). */
export const THREE_FOULS_SECONDS = 30;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function updatePlayer(state: GameState, id: number, patch: (p: Player) => Partial<Player>): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === id ? { ...p, ...patch(p) } : p)),
  };
}

function getRound(state: GameState, round = state.currentRound): RoundData {
  return state.rounds[round] ?? createRound();
}

function updateRound(state: GameState, patch: (r: RoundData) => RoundData): GameState {
  return {
    ...state,
    rounds: { ...state.rounds, [state.currentRound]: patch(getRound(state)) },
  };
}

/** Флаг inVoting у игроков = присутствие среди кандидатов текущего круга. */
function syncInVoting(state: GameState): GameState {
  const candidates = new Set(getRound(state).candidates);
  let changed = false;
  const players = state.players.map((p) => {
    const inVoting = candidates.has(p.id);
    if (inVoting === p.inVoting) return p;
    changed = true;
    return { ...p, inVoting };
  });
  return changed ? { ...state, players } : state;
}

/**
 * Автораспределение ролей.
 * Если вручную выставлены ровно 1 Шериф, 1 Дон и 2 Мафии — все
 * остальные (не назначенные или «автомирные») становятся Мирными.
 * Если ключевые роли неполные — «автомирные» сбрасываются в «не назначена».
 */
export function applyAutoRoles(players: Player[]): Player[] {
  const manual = players.filter((p) => !p.roleAuto);
  const count = (role: Player['role']) => manual.filter((p) => p.role === role).length;
  const complete =
    count('sheriff') === ROLE_LIMITS.sheriff &&
    count('don') === ROLE_LIMITS.don &&
    count('mafia') === ROLE_LIMITS.mafia;

  return players.map((p) => {
    if (complete && (p.role === 'none' || p.roleAuto)) {
      return p.role === 'civilian' && p.roleAuto ? p : { ...p, role: 'civilian', roleAuto: true };
    }
    if (!complete && p.roleAuto) return { ...p, role: 'none', roleAuto: false };
    return p;
  });
}

/** Следующий игрок в игре по кругу 1→10→1, пропуская выбывших. */
export function nextActiveIndex(players: Player[], from: number): number {
  for (let step = 1; step <= PLAYERS_COUNT; step++) {
    const i = (from + step) % PLAYERS_COUNT;
    if (!isPlayerOut(players[i])) return i;
  }
  return from; // все выбыли — оставляем как есть
}

/**
 * Сброс таймера (без запуска). Если у текущего игрока 3 фола,
 * на речь даётся 30 секунд вместо минуты (п. 6.4).
 */
function resetTimer(state: GameState): GameState {
  const current = state.players[state.currentPlayerIndex];
  const remaining =
    current && current.fouls === 3 ? Math.min(state.timer.duration, THREE_FOULS_SECONDS) : state.timer.duration;
  return { ...state, timer: { ...state.timer, remaining, isRunning: false, endsAt: null } };
}

/** Передать ход следующему игроку и сбросить таймер. */
function passTurn(state: GameState): GameState {
  return resetTimer({
    ...state,
    currentPlayerIndex: nextActiveIndex(state.players, state.currentPlayerIndex),
  });
}

/**
 * Перейти к кругу. При первом переходе в новый круг его открывает игрок,
 * следующий за тем, кто открывал предыдущий день (п. 4.4.2).
 */
function goToRound(state: GameState, target: number): GameState {
  const round = Math.max(1, Math.round(target));
  if (state.rounds[round]) return syncInVoting({ ...state, currentRound: round });

  const prevStarter = state.roundStarters[round - 1] ?? state.roundStarters[state.currentRound] ?? 0;
  const starter = nextActiveIndex(state.players, prevStarter);
  return syncInVoting(
    resetTimer({
      ...state,
      currentRound: round,
      rounds: { ...state.rounds, [round]: createRound() },
      roundStarters: { ...state.roundStarters, [round]: starter },
      currentPlayerIndex: starter,
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Редьюсер                                                            */
/* ------------------------------------------------------------------ */

export function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    /* ---------- Игроки ---------- */
    case 'SET_NICK':
      return updatePlayer(state, action.id, () => ({ nick: action.nick }));

    case 'SET_ROLE': {
      const players = state.players.map((p) =>
        p.id === action.id ? { ...p, role: action.role, roleAuto: false } : p,
      );
      return { ...state, players: applyAutoRoles(players) };
    }

    case 'SET_FOULS': {
      // 4-й фол — игрок удаляется (п. 6.5); если фол сняли — возвращается.
      const fouls = clampInt(action.value, 0, 4);
      let next = updatePlayer(state, action.id, () => ({ fouls, isRemoved: fouls >= 4 }));
      // Если это текущий игрок — пересчитать время речи (3 фола → 30 секунд).
      if (state.players[state.currentPlayerIndex]?.id === action.id && !state.timer.isRunning) next = resetTimer(next);
      return next;
    }

    case 'SET_POINTS':
      return updatePlayer(state, action.id, () => ({ points: clampTenth(action.value, POINTS_MIN, POINTS_MAX) }));

    case 'SET_DM':
      return updatePlayer(state, action.id, () => ({ dm: clampTenth(action.value, 0, DM_MAX) }));

    case 'TOGGLE_KILLED':
      return updatePlayer(state, action.id, (p) => ({ isKilled: !p.isKilled }));

    case 'TOGGLE_VOTED_OUT':
      return updatePlayer(state, action.id, (p) => ({ isVotedOut: !p.isVotedOut }));

    case 'TOGGLE_ROLES_HIDDEN':
      return { ...state, rolesHidden: !state.rolesHidden };

    /* ---------- Ход и круги ---------- */
    case 'SET_ROUND':
      return goToRound(state, action.round);

    case 'SET_CURRENT_PLAYER':
      return resetTimer({ ...state, currentPlayerIndex: clampInt(action.index, 0, PLAYERS_COUNT - 1) });

    case 'NEXT_PLAYER':
      return passTurn(state);

    /* ---------- Голосование (всегда для текущего круга) ---------- */
    case 'TOGGLE_NOMINATION': {
      const round = getRound(state);
      if (round.voting.stage !== 'main') return state; // после подведения итога состав не меняем
      const already = round.candidates.includes(action.id);
      const player = state.players.find((p) => p.id === action.id);
      if (!already && (!player || isPlayerOut(player))) return state; // выбывших не выдвигаем
      const next = already
        ? removeCandidate(round, action.id)
        : { ...round, candidates: [...round.candidates, action.id], votes: { ...round.votes, [action.id]: 0 } };
      return syncInVoting(updateRound(state, () => next));
    }

    case 'REMOVE_CANDIDATE':
      if (getRound(state).voting.stage !== 'main') return state;
      return syncInVoting(updateRound(state, (r) => removeCandidate(r, action.id)));

    case 'SET_VOTES': {
      const r = getRound(state);
      const idx = r.candidates.indexOf(action.id);
      // У последнего кандидата голоса считаются автоматически.
      if (r.voting.stage !== 'main' || idx < 0 || idx === r.candidates.length - 1) return state;
      const max = maxVotesFor(r.candidates, r.votes, aliveCount(state.players), action.id);
      return updateRound(state, () => ({ ...r, votes: { ...r.votes, [action.id]: clampInt(action.value, 0, max) } }));
    }

    case 'SET_REVOTE_VOTES': {
      const r = getRound(state);
      const v = r.voting;
      const idx = v.revoteCandidates.indexOf(action.id);
      if (v.stage !== 'revote' || idx < 0 || idx === v.revoteCandidates.length - 1) return state;
      const max = maxVotesFor(v.revoteCandidates, v.revoteVotes, aliveCount(state.players), action.id);
      return updateRound(state, () => ({
        ...r,
        voting: { ...v, revoteVotes: { ...v.revoteVotes, [action.id]: clampInt(action.value, 0, max) } },
      }));
    }

    case 'SAVE_VOTING':
      return saveVoting(state);

    case 'RESOLVE_RAISE': {
      const r = getRound(state);
      if (r.voting.stage !== 'raise') return state;
      const ids = r.voting.revoteCandidates;
      const result: VotingResult = {
        kind: action.raise ? 'raised' : 'left',
        playerIds: ids,
        alive: aliveCount(state.players),
        penaltyIds: [],
      };
      const next = action.raise ? setVotedOut(state, ids, true) : state;
      return updateRound(next, (rr) => ({ ...rr, voting: { ...rr.voting, stage: 'done', result } }));
    }

    case 'UNDO_VOTING': {
      const res = getRound(state).voting.result;
      let next = state;
      if (res && (res.kind === 'out' || res.kind === 'raised')) next = setVotedOut(next, res.playerIds, false);
      if (res && res.kind === 'stay_penalty') next = addDm(next, res.penaltyIds, -SPLIT_PENALTY);
      return syncInVoting(updateRound(next, (rr) => ({ ...rr, voting: createVoting() })));
    }

    /* ---------- Ночь ---------- */
    case 'SET_NIGHT_DRAFT':
      return { ...state, nightDraft: { ...state.nightDraft, [action.field]: action.value } };

    case 'SAVE_NIGHT': {
      const draft = { ...state.nightDraft };
      // В ночь первого отстрела Дон не может проверить того, в кого стрелял (п. 4.6.9).
      if (firstShotId(state.rounds) == null && draft.shotId != null && draft.donCheckId === draft.shotId) {
        draft.donCheckId = null;
      }
      const night = { ...draft, id: uid(), number: state.nightCounter, savedAt: action.now };

      // 1. Отстрел: выбранный игрок получает isKilled = true.
      let next: GameState =
        night.shotId != null ? updatePlayer(state, night.shotId, () => ({ isKilled: true })) : state;

      // 2. Ночь — в историю текущего круга, счётчик, очистка черновика.
      next = updateRound(next, (r) => ({ ...r, nights: [...r.nights, night] }));
      next = {
        ...next,
        nightCounter: state.nightCounter + 1,
        nightDraft: { shotId: null, donCheckId: null, sheriffCheckId: null },
      };

      // 3. Наступает следующий день: новый круг, его открывает следующий по очереди игрок.
      return goToRound(next, state.currentRound + 1);
    }

    case 'DELETE_NIGHT':
      // Метку «убит» не снимаем автоматически — ведущий снимет её вручную, если нужно.
      return {
        ...state,
        rounds: Object.fromEntries(
          Object.entries(state.rounds).map(([k, r]) => [k, { ...r, nights: r.nights.filter((n) => n.id !== action.nightId) }]),
        ),
      };

    /* ---------- ЛХ ---------- */
    case 'SET_BEST_MOVE': {
      const candidate = bestMoveCandidates(state).find((c) => c.playerId === action.playerId);
      if (!candidate) return state;
      const picks = Array.from(new Set(action.picks)).filter((id) => id !== action.playerId).slice(0, 3);
      const blackCount = picks.filter((id) => {
        const p = state.players.find((pl) => pl.id === id);
        return p ? isBlackRole(p.role) : false;
      }).length;
      const bonus = BEST_MOVE_BONUS[blackCount] ?? 0;
      return {
        ...state,
        bestMoves: {
          ...state.bestMoves,
          [action.playerId]: { playerId: action.playerId, reason: candidate.reason, picks, blackCount, bonus },
        },
      };
    }

    case 'CLEAR_BEST_MOVE': {
      if (!state.bestMoves[action.playerId]) return state;
      const bestMoves = { ...state.bestMoves };
      delete bestMoves[action.playerId];
      return { ...state, bestMoves };
    }

    /* ---------- Протокол ---------- */
    case 'SET_PROTOCOL_RECORDER':
      return { ...state, protocolRecorderId: action.id };

    case 'ADD_PROTOCOL_ENTRY': {
      if (state.protocolRecorderId == null) return state;
      return {
        ...state,
        protocol: [
          ...state.protocol,
          {
            id: uid(),
            round: state.currentRound,
            recorderId: state.protocolRecorderId,
            recordedId: action.recordedId,
            role: action.role,
          },
        ],
      };
    }

    case 'UPDATE_PROTOCOL_ENTRY':
      return {
        ...state,
        protocol: state.protocol.map((e) => (e.id === action.entryId ? { ...e, role: action.role } : e)),
      };

    case 'REMOVE_PROTOCOL_ENTRY':
      return { ...state, protocol: state.protocol.filter((e) => e.id !== action.entryId) };

    case 'SET_OPINION':
      return { ...state, opinion: action.text };

    /* ---------- Таймер ---------- */
    case 'TIMER_SET_DURATION':
      return resetTimer({ ...state, timer: { ...state.timer, duration: action.duration } });

    case 'TIMER_START': {
      if (state.timer.isRunning) return state;
      const remaining = state.timer.remaining > 0 ? state.timer.remaining : state.timer.duration;
      return {
        ...state,
        timer: { ...state.timer, remaining, isRunning: true, endsAt: action.now + remaining * 1000 },
      };
    }

    case 'TIMER_PAUSE': {
      if (!state.timer.isRunning || state.timer.endsAt == null) return state;
      const remaining = Math.max(0, Math.ceil((state.timer.endsAt - action.now) / 1000));
      return { ...state, timer: { ...state.timer, remaining, isRunning: false, endsAt: null } };
    }

    case 'TIMER_RESET':
      return resetTimer(state);

    case 'TIMER_TICK': {
      if (!state.timer.isRunning || state.timer.endsAt == null) return state;
      const remaining = Math.max(0, Math.ceil((state.timer.endsAt - action.now) / 1000));
      if (remaining === state.timer.remaining) return state; // без лишних перерисовок
      return { ...state, timer: { ...state.timer, remaining } };
    }

    case 'TIMER_ENDED': {
      if (!state.timer.isRunning) return state; // защита от двойного срабатывания
      const next = passTurn(state);
      return { ...next, timer: { ...next.timer, endedCount: state.timer.endedCount + 1 } };
    }

    /* ---------- Игра ---------- */
    case 'RESET_GAME':
      return createInitialState();

    default: {
      // Проверка полноты switch на этапе компиляции.
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

function removeCandidate(round: RoundData, id: number): RoundData {
  const votes = { ...round.votes };
  delete votes[id];
  return { ...round, candidates: round.candidates.filter((c) => c !== id), votes };
}

function setVotedOut(state: GameState, ids: number[], value: boolean): GameState {
  const set = new Set(ids);
  return { ...state, players: state.players.map((p) => (set.has(p.id) ? { ...p, isVotedOut: value } : p)) };
}

function addDm(state: GameState, ids: number[], delta: number): GameState {
  const set = new Set(ids);
  return {
    ...state,
    players: state.players.map((p) => (set.has(p.id) ? { ...p, dm: clampTenth(p.dm + delta, 0, DM_MAX) } : p)),
  };
}

/**
 * Подведение итога голосования по правилам (п. 4.5.10–4.5.14, 7.11).
 *
 * main:
 *  - первый день, один кандидат — голосование не проводится;
 *  - один лидер — заголосован;
 *  - деление: если оно допустимо — повторное голосование между лидерами, иначе игроки остаются.
 * revote:
 *  - один лидер — заголосован;
 *  - поровну, но среди меньшего числа — ещё одно повторное голосование между ними;
 *  - поровну среди тех же: в разрешённых делениях (5/10, 2/8, 4/8, 2/6, 3/6, 2/4) — голосование за подъём;
 *    иначе игроки остаются, а при 9 игроках красные получают −0.3.
 */
function saveVoting(state: GameState): GameState {
  const r = getRound(state);
  const v = r.voting;
  const alive = aliveCount(state.players);

  const finish = (s: GameState, result: VotingResult) =>
    updateRound(s, (rr) => ({ ...rr, voting: { ...rr.voting, stage: 'done', result } }));
  const out = (s: GameState, id: number, votes: number) =>
    finish(setVotedOut(s, [id], true), { kind: 'out', playerIds: [id], votes, alive, penaltyIds: [] });
  const startRevote = (s: GameState, ids: number[], aliveAtTie: number) =>
    updateRound(s, (rr) => ({
      ...rr,
      voting: {
        ...rr.voting,
        stage: 'revote',
        revoteCandidates: ids,
        revoteVotes: Object.fromEntries(ids.map((id) => [id, 0])),
        aliveAtTie,
      },
    }));

  if (v.stage === 'main') {
    if (!r.candidates.length) return state;
    if (state.currentRound === 1 && r.candidates.length === 1) {
      return finish(state, {
        kind: 'no_vote',
        playerIds: r.candidates,
        alive,
        penaltyIds: [],
        reason: 'В первый день выставлен один кандидат — голосование не проводится (п. 4.5.10).',
      });
    }
    const filled = fillVotes(r.candidates, r.votes, alive);
    const top = leaders(r.candidates, filled);
    const saved = updateRound(state, (rr) => ({ ...rr, votes: filled }));
    if (top.length === 1) return out(saved, top[0], filled[top[0]]);

    const check = splitCheck(state.currentRound, top.length, alive);
    if (!check.ok) {
      return finish(saved, { kind: 'no_vote', playerIds: top, alive, penaltyIds: [], reason: check.reason });
    }
    return startRevote(saved, top, alive);
  }

  if (v.stage === 'revote') {
    const filled = fillVotes(v.revoteCandidates, v.revoteVotes, alive);
    const top = leaders(v.revoteCandidates, filled);
    const saved = updateRound(state, (rr) => ({ ...rr, voting: { ...rr.voting, revoteVotes: filled } }));
    if (top.length === 1) return out(saved, top[0], filled[top[0]]);

    // Поровну среди меньшего числа кандидатов — ещё одно повторное голосование (п. 4.5.12.2).
    if (top.length < v.revoteCandidates.length) return startRevote(saved, top, v.aliveAtTie ?? alive);

    // То же деление второй раз.
    if (raiseAllowed(top.length, alive)) {
      return updateRound(saved, (rr) => ({ ...rr, voting: { ...rr.voting, stage: 'raise', revoteCandidates: top } }));
    }
    if ((v.aliveAtTie ?? alive) === PENALTY_AT) {
      // Красным в игре −0.3, чёрным штраф не начисляется (п. 4.5.14, 7.11.4).
      const penaltyIds = state.players.filter((p) => !isPlayerOut(p) && isRedRole(p.role)).map((p) => p.id);
      return finish(addDm(saved, penaltyIds, SPLIT_PENALTY), { kind: 'stay_penalty', playerIds: top, alive, penaltyIds });
    }
    return finish(saved, { kind: 'stay', playerIds: top, alive, penaltyIds: [] });
  }

  return state;
}
