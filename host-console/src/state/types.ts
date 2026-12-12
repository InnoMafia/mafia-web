/**
 * Типы состояния пульта ведущего.
 * Всё состояние текущей игры — один объект GameState, который целиком
 * сохраняется в localStorage.
 */

/** 'none' — роль ещё не назначена. */
export type Role = 'none' | 'civilian' | 'mafia' | 'don' | 'sheriff';

export interface Player {
  /** Номер за столом, 1–10. */
  id: number;
  nick: string;
  role: Role;
  /**
   * true — роль «Мирный» выставлена автоматически (автораспределение).
   * Такие роли пересчитываются, когда ключевые роли меняются.
   */
  roleAuto: boolean;
  /** Фолы, 0–4. На 4-м фоле игрок удаляется (п. 6.5). */
  fouls: number;
  /** Допы от судьи, −2…2, шаг 0.1 (п. 8.4.3–8.4.4). */
  points: number;
  /**
   * Минус: технические фолы, удаления, ППК, штраф −0.3 за двойное деление при 9 игроках.
   * Хранится положительным числом, 0–3.
   */
  dm: number;
  isKilled: boolean;
  isVotedOut: boolean;
  /** Удалён: 4-й или дисквалифицирующий фол. */
  isRemoved: boolean;
  /** Выставлен кандидатом в голосовании текущего круга (синхронизируется редьюсером). */
  inVoting: boolean;
}

export interface NightDraft {
  shotId: number | null;
  donCheckId: number | null;
  sheriffCheckId: number | null;
}

export interface Night extends NightDraft {
  id: string;
  /** Сквозной номер ночи с отстрелом (nightCounter на момент сохранения). */
  number: number;
  savedAt: number;
}

/**
 * Этап голосования круга:
 * main   — основное голосование;
 * revote — деление: повторное голосование между игроками с равным числом голосов;
 * raise  — то же деление второй раз в разрешённом случае (п. 7.11.5): голосуют за подъём всех;
 * done   — итог подведён.
 */
export type VotingStage = 'main' | 'revote' | 'raise' | 'done';

export type VotingResultKind =
  | 'out' // заголосован один игрок
  | 'raised' // подняли всех участников деления
  | 'left' // голосование за подъём — оставили
  | 'stay' // то же деление второй раз — игроки остаются (п. 4.5.12.3)
  | 'stay_penalty' // то же при 9 игроках — красным −0.3 (п. 4.5.14)
  | 'no_vote'; // голосование не проводится (п. 4.5.10, недопустимое деление)

export interface VotingResult {
  kind: VotingResultKind;
  /** Кого это касается: заголосованный или участники деления. */
  playerIds: number[];
  /** Сколько голосов было у заголосованного (для kind = 'out'). */
  votes?: number;
  /** Сколько игроков было в игре в момент голосования. */
  alive: number;
  /** Кому начислен штраф −0.3 — чтобы итог можно было отменить. */
  penaltyIds: number[];
  /** Пояснение (для no_vote). */
  reason?: string;
}

export interface VotingState {
  stage: VotingStage;
  /** Кандидаты повторного голосования. */
  revoteCandidates: number[];
  /** Голоса повторного голосования. */
  revoteVotes: Record<number, number>;
  /** Сколько игроков было в игре, когда случилось первое деление. */
  aliveAtTie: number | null;
  result: VotingResult | null;
}

export interface RoundData {
  /** id игроков, выставленных на голосование, в порядке выдвижения. */
  candidates: number[];
  /**
   * Голоса за кандидатов. У последнего кандидата число считается автоматически
   * (п. 4.5.8): все, кто в игре, минус голоса за остальных.
   */
  votes: Record<number, number>;
  voting: VotingState;
  /** Ночь после этого дня (обычно одна). */
  nights: Night[];
}

/** Лучший ход (ЛХ). */
export interface BestMove {
  playerId: number;
  /** 'pu' — первый убитый; 'slom' — заголосован при 10 игроках (п. 7.13), без Ci. */
  reason: 'pu' | 'slom';
  /** Три названных игрока. */
  picks: number[];
  /** Сколько из них чёрные на момент записи. */
  blackCount: number;
  /** Баллы: 1 чёрный — 0.1, 2 — 0.3, 3 — 0.6 (п. 8.3.5). */
  bonus: number;
}

export interface ProtocolEntry {
  id: string;
  /** Круг, к которому относится запись. */
  round: number;
  /** Кто записывает протокол. */
  recorderId: number;
  /** О ком запись. */
  recordedId: number;
  /** Какую роль записывающий приписывает игроку. */
  role: Role;
}

/** 60 — речь, 30 — оправдание при делении / речь с 3 фолами, 20 — ЛХ. */
export type TimerDuration = 60 | 30 | 20;

export interface TimerState {
  duration: TimerDuration;
  /** Оставшиеся секунды. */
  remaining: number;
  isRunning: boolean;
  /** Момент окончания (ms) при запущенном таймере — для восстановления после перезагрузки. */
  endsAt: number | null;
  /** Счётчик завершений — компонент таймера по нему запускает вспышку. */
  endedCount: number;
}

export interface GameState {
  version: 1;
  players: Player[];
  rolesHidden: boolean;
  /** Номер круга = номер игрового дня. */
  currentRound: number;
  /** Индекс активного игрока, 0–9. */
  currentPlayerIndex: number;
  /** Кто открывает обсуждение в каждом круге (индекс 0–9), п. 4.4.2. */
  roundStarters: Record<number, number>;
  rounds: Record<number, RoundData>;
  /** Номер текущей ночи с отстрелом. */
  nightCounter: number;
  /** Выбор в ночной панели до нажатия «Сохранить ночь». */
  nightDraft: NightDraft;
  protocol: ProtocolEntry[];
  /** Игрок, который сейчас записывает протокол. */
  protocolRecorderId: number | null;
  opinion: string;
  /** ЛХ по игрокам: { [playerId]: BestMove }. */
  bestMoves: Record<number, BestMove>;
  timer: TimerState;
}
