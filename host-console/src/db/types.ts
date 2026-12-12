import type { ProtocolEntry, Role, RoundData } from '../state/types';

/**
 * Хранилище завершённых игр, турниров и игроков.
 * Пока бэкенда нет — живёт в localStorage браузера, с экспортом и импортом в JSON-файл.
 */

export interface Tournament {
  id: string;
  name: string;
  createdAt: number;
}

export type Winner = 'red' | 'black' | 'draw';

export interface GamePlayerRecord {
  /** Место за столом, 1–10. */
  seat: number;
  nick: string;
  role: Role;
  /** Допы судьи (могут быть отрицательными). */
  extra: number;
  /** Баллы за ЛХ. */
  lh: number;
  /** Минус: технические фолы, удаления, ППК, штраф за деление (положительное число). */
  minus: number;
  fouls: number;
  /** Первый убитый (ПУ). */
  isFirstKilled: boolean;
  /** Почему был ЛХ: первый убитый или «слом» при 10 игроках (без Ci). */
  lhReason: 'pu' | 'slom' | null;
  /** Сколько чёрных названо в ЛХ — для компенсации Ci (п. 8.6.4). */
  lhBlacks: number;
  /** Как покинул игру. */
  out: 'killed' | 'voted' | 'removed' | null;
}

export interface GameRecord {
  id: string;
  /** Номер игры в турнире. */
  number: number;
  tournamentId: string;
  tour: number;
  judge: string;
  /** Дата и время игры (ms). */
  date: number;
  winner: Winner;
  players: GamePlayerRecord[];
  /** Снимок голосований и ночей — для страницы игры. */
  rounds: Record<number, RoundData>;
  protocol: ProtocolEntry[];
  opinion: string;
}

export interface DbState {
  version: 1;
  tournaments: Tournament[];
  activeTournamentId: string;
  games: GameRecord[];
  /** Общий список игроков — для подсказок ников. */
  playerNames: string[];
  /** Последний судья — подставляется при сохранении игры. */
  judge: string;
}

export type DbAction =
  | { type: 'ADD_TOURNAMENT'; id: string; name: string; now: number }
  | { type: 'RENAME_TOURNAMENT'; id: string; name: string }
  | { type: 'DELETE_TOURNAMENT'; id: string }
  | { type: 'SET_ACTIVE_TOURNAMENT'; id: string }
  | { type: 'ADD_GAME'; game: Omit<GameRecord, 'number'> }
  | { type: 'UPDATE_GAME'; id: string; patch: Partial<Pick<GameRecord, 'winner' | 'tour' | 'judge' | 'date' | 'players'>> }
  | { type: 'DELETE_GAME'; id: string }
  | { type: 'ADD_PLAYER_NAMES'; names: string[] }
  | { type: 'REMOVE_PLAYER_NAME'; name: string }
  | { type: 'SET_JUDGE'; judge: string }
  | { type: 'IMPORT'; state: DbState };
