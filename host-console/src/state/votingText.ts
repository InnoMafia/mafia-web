import type { VotingResult } from './types';
import { SPLIT_PENALTY } from './voting';

export const listPlayers = (ids: number[]) => ids.map((id) => `Игрок ${id}`).join(', ');

export function votesWord(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'голос';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'голоса';
  return 'голосов';
}

/** Текст итога голосования — в пульте и на странице игры. */
export function votingResultText(res: VotingResult): string {
  switch (res.kind) {
    case 'out':
      return `Заголосован: ${listPlayers(res.playerIds)} — ${res.votes} ${votesWord(res.votes ?? 0)}${res.alive === 10 ? ' (слом стола при 10 игроках — право на ЛХ)' : ''}`;
    case 'raised':
      return `Повторное деление. Подняли: ${listPlayers(res.playerIds)}`;
    case 'left':
      return `Повторное деление. Голосование за подъём — оставили: ${listPlayers(res.playerIds)}`;
    case 'stay':
      return `Повторное деление между теми же игроками — остаются: ${listPlayers(res.playerIds)}`;
    case 'stay_penalty':
      return `Повторное деление при 9 игроках — остаются (${listPlayers(res.playerIds)}). Красным в игре −${SPLIT_PENALTY}: ${listPlayers(res.penaltyIds)}.`;
    case 'no_vote':
      return res.reason ?? 'Голосование не проводится.';
  }
}
