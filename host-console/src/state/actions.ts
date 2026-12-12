import type { NightDraft, Role, TimerDuration } from './types';

/**
 * Все экшены редьюсера. Время (now) передаётся снаружи,
 * чтобы редьюсер оставался чистой функцией.
 */
export type Action =
  // Игроки
  | { type: 'SET_NICK'; id: number; nick: string }
  | { type: 'SET_ROLE'; id: number; role: Role }
  | { type: 'SET_FOULS'; id: number; value: number }
  | { type: 'SET_POINTS'; id: number; value: number }
  | { type: 'SET_DM'; id: number; value: number }
  | { type: 'TOGGLE_KILLED'; id: number }
  | { type: 'TOGGLE_VOTED_OUT'; id: number }
  | { type: 'TOGGLE_ROLES_HIDDEN' }
  // Ход и круги
  | { type: 'SET_ROUND'; round: number }
  | { type: 'SET_CURRENT_PLAYER'; index: number }
  | { type: 'NEXT_PLAYER' }
  // Голосование
  | { type: 'TOGGLE_NOMINATION'; id: number }
  | { type: 'REMOVE_CANDIDATE'; id: number }
  | { type: 'SET_VOTES'; id: number; value: number }
  | { type: 'SET_REVOTE_VOTES'; id: number; value: number }
  /** Подвести итог текущего этапа голосования. */
  | { type: 'SAVE_VOTING' }
  /** Повторный попил: true — подняли всех, false — оставили. */
  | { type: 'RESOLVE_RAISE'; raise: boolean }
  /** Отменить итог и вернуться к основному голосованию. */
  | { type: 'UNDO_VOTING' }
  // Ночь
  | { type: 'SET_NIGHT_DRAFT'; field: keyof NightDraft; value: number | null }
  | { type: 'SAVE_NIGHT'; now: number }
  | { type: 'DELETE_NIGHT'; nightId: string }
  // Лучший ход (ПУ или «слом» при 10 игроках)
  | { type: 'SET_BEST_MOVE'; playerId: number; picks: number[] }
  | { type: 'CLEAR_BEST_MOVE'; playerId: number }
  // Протокол
  | { type: 'SET_PROTOCOL_RECORDER'; id: number | null }
  | { type: 'ADD_PROTOCOL_ENTRY'; recordedId: number; role: Role }
  | { type: 'UPDATE_PROTOCOL_ENTRY'; entryId: string; role: Role }
  | { type: 'REMOVE_PROTOCOL_ENTRY'; entryId: string }
  | { type: 'SET_OPINION'; text: string }
  // Таймер
  | { type: 'TIMER_SET_DURATION'; duration: TimerDuration }
  | { type: 'TIMER_START'; now: number }
  | { type: 'TIMER_PAUSE'; now: number }
  | { type: 'TIMER_RESET' }
  | { type: 'TIMER_TICK'; now: number }
  | { type: 'TIMER_ENDED' }
  // Игра целиком
  | { type: 'RESET_GAME' };
