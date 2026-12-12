import type { GameState, Player, Role, RoundData } from './types';

/**
 * Чистые функции голосования, делений, ЛХ и итога игры по Официальным правилам.
 * Используются и в редьюсере, и в компонентах.
 */

export const isPlayerOut = (p: Player) => p.isKilled || p.isVotedOut || p.isRemoved;

/** Сколько игроков сейчас в игре. */
export const aliveCount = (players: Player[]) => players.filter((p) => !isPlayerOut(p)).length;

export const isRedRole = (role: Role) => role === 'civilian' || role === 'sheriff';
export const isBlackRole = (role: Role) => role === 'mafia' || role === 'don';

/**
 * Голоса с автоподсчётом (п. 4.5.8): кто не проголосовал, голосует против последнего кандидата.
 * Пример: в игре 7, за первого 3 → у второго 4.
 */
export function fillVotes(candidates: number[], votes: Record<number, number>, alive: number): Record<number, number> {
  const result: Record<number, number> = {};
  let sum = 0;
  candidates.forEach((id, i) => {
    if (i === candidates.length - 1) return;
    const v = votes[id] ?? 0;
    result[id] = v;
    sum += v;
  });
  if (candidates.length) result[candidates[candidates.length - 1]] = Math.max(0, alive - sum);
  return result;
}

/** Максимум голосов кандидату (не последнему), чтобы сумма не превысила число игроков. */
export function maxVotesFor(candidates: number[], votes: Record<number, number>, alive: number, id: number): number {
  const others = candidates
    .slice(0, -1)
    .filter((c) => c !== id)
    .reduce((sum, c) => sum + (votes[c] ?? 0), 0);
  return Math.max(0, alive - others);
}

/** Кандидаты с наибольшим числом голосов (больше одного — деление). */
export function leaders(candidates: number[], filled: Record<number, number>): number[] {
  if (!candidates.length) return [];
  const max = Math.max(...candidates.map((id) => filled[id] ?? 0));
  return candidates.filter((id) => (filled[id] ?? 0) === max);
}

/**
 * Можно ли переголосовывать это деление.
 * - Первый день: делить можно только двоих (п. 4.5.10).
 * - 10 игроков после промаха: только двоих или пятерых.
 *
 * Деление троих при 9 игроках правилами запрещено (п. 4.5.14), но если стол всё же поделился,
 * проводится переголосование, а при повторном делении игроки остаются и красные получают −0.3.
 */
export function splitCheck(round: number, tied: number, alive: number): { ok: true } | { ok: false; reason: string } {
  if (round === 1 && tied > 2) {
    return { ok: false, reason: 'В первый день делить больше двух кандидатур нельзя — наступает ночь (п. 4.5.10).' };
  }
  if (alive === 10 && round > 1 && tied !== 2 && tied !== 5) {
    return { ok: false, reason: 'При 10 игроках делить можно только двоих или пятерых — игроки остаются.' };
  }
  return { ok: true };
}

/** Запрещённое деление: троих при 9 игроках (п. 4.5.14) — показываем предупреждение. */
export const isForbiddenSplit = (tied: number, alive: number) => tied === 3 && alive === 9;

/** Деления, после повторения которых голосуют за подъём всех (п. 7.11.5): игроков в делении / игроков за столом. */
export const RAISE_ALLOWED = ['5/10', '2/8', '4/8', '2/6', '3/6', '2/4'];
export const raiseAllowed = (tied: number, alive: number) => RAISE_ALLOWED.includes(`${tied}/${alive}`);

/** При скольких игроках повторное деление с оставлением штрафует красных. */
export const PENALTY_AT = 9;
export const SPLIT_PENALTY = 0.3;

/** ЛХ: 1 чёрный — 0.1, 2 — 0.3, 3 — 0.6. */
export const BEST_MOVE_BONUS = [0, 0.1, 0.3, 0.6] as const;

/** Первый отстрелянный игрок за игру (по номеру ночи). */
export function firstShotId(rounds: Record<number, RoundData>): number | null {
  const nights = Object.values(rounds)
    .flatMap((r) => r.nights)
    .filter((n) => n.shotId != null)
    .sort((a, b) => a.number - b.number);
  return nights[0]?.shotId ?? null;
}

/** Номер ночи первого отстрела — в эту ночь Дон не может проверять того, в кого стрелял (п. 4.6.9). */
export function isFirstShotNight(rounds: Record<number, RoundData>): boolean {
  return firstShotId(rounds) == null;
}

/** Сколько игроков покинуло игру по голосованию в первый день. */
export function firstDayOutCount(rounds: Record<number, RoundData>): number {
  const res = rounds[1]?.voting.result;
  if (!res) return 0;
  if (res.kind === 'out' || res.kind === 'raised') return res.playerIds.length;
  return 0;
}

/**
 * Кто имеет право на ЛХ:
 * - первый убитый, если в первый день по голосованию ушли меньше двух игроков (п. 7.10, 8.3.6);
 * - игрок, заголосованный при 10 игроках — «слом» стола (п. 7.13).
 */
export function bestMoveCandidates(state: Pick<GameState, 'rounds'>): { playerId: number; reason: 'pu' | 'slom' }[] {
  const list: { playerId: number; reason: 'pu' | 'slom' }[] = [];
  const pu = firstShotId(state.rounds);
  if (pu != null && firstDayOutCount(state.rounds) < 2) list.push({ playerId: pu, reason: 'pu' });
  Object.values(state.rounds).forEach((r) => {
    const res = r.voting.result;
    if (res?.kind === 'out' && res.alive === 10 && !list.some((x) => x.playerId === res.playerIds[0])) {
      list.push({ playerId: res.playerIds[0], reason: 'slom' });
    }
  });
  return list;
}

/** Причина, по которой ПУ лишён ЛХ (для подсказки в интерфейсе). */
export function puBestMoveBlocked(rounds: Record<number, RoundData>): boolean {
  return firstShotId(rounds) != null && firstDayOutCount(rounds) >= 2;
}

/**
 * Итог игры (п. 1.4). null — игра продолжается или роли назначены не всем.
 * Красные побеждают, когда выбыли все чёрные; чёрные — когда их не меньше, чем красных.
 */
export function detectWinner(players: Player[]): 'red' | 'black' | null {
  if (players.some((p) => p.role === 'none')) return null;
  const alive = players.filter((p) => !isPlayerOut(p));
  const blacks = alive.filter((p) => isBlackRole(p.role)).length;
  const reds = alive.filter((p) => isRedRole(p.role)).length;
  if (blacks === 0) return 'red';
  if (blacks >= reds) return 'black';
  return null;
}
