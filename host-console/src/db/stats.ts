import type { Role } from '../state/types';
import { isBlackRole, isRedRole } from '../state/voting';
import { nickKey } from './dbReducer';
import type { GamePlayerRecord, GameRecord } from './types';

/**
 * Подсчёт турнирной таблицы по разделу 8 Официальных правил.
 *
 * Σ    = победы + Σ+ + Ci
 * Σ+   = Допы + ЛХ − Минусы
 * Р.   = Σ × доля побед
 * μ    = Σ / игры
 * Ci   — компенсация первому убитому (п. 8.6)
 */

export const isWin = (p: Pick<GamePlayerRecord, 'role'>, winner: GameRecord['winner']) =>
  (winner === 'red' && isRedRole(p.role)) || (winner === 'black' && isBlackRole(p.role));

/** При ничьей положительные допы не начисляются (п. 8.4.8). */
export const effectiveExtra = (p: GamePlayerRecord, winner: GameRecord['winner']) =>
  winner === 'draw' ? Math.min(0, p.extra) : p.extra;

const round3 = (v: number) => Math.round(v * 1000) / 1000;

export interface TableRow {
  key: string;
  nick: string;
  games: number;
  wins: number;
  /** Победы Доном или Шерифом — для равенства баллов (п. 8.7.4). */
  winsDonSheriff: number;
  /** Сколько раз был первым убитым. */
  firstKilled: number;
  lh: number;
  extras: number;
  minus: number;
  ci: number;
  sumPlus: number;
  sum: number;
  rating: number;
  mu: number;
  /** Допы + ЛХ по картам — для номинаций. */
  byRole: Record<Role, number>;
}

export interface TableFilters {
  from?: string; // yyyy-mm-dd
  to?: string;
  minGames?: number;
}

export function filterGames(games: GameRecord[], tournamentId: string, f: TableFilters = {}): GameRecord[] {
  const from = f.from ? new Date(`${f.from}T00:00:00`).getTime() : -Infinity;
  const to = f.to ? new Date(`${f.to}T23:59:59`).getTime() : Infinity;
  return games.filter((g) => g.tournamentId === tournamentId && g.date >= from && g.date <= to);
}

/**
 * Компенсация Ci (п. 8.6.2): Ci = i × 0.4 / B при i ≤ B, иначе 0.4.
 * i — сколько раз игрок был убит первым за красного или Шерифа, B — 40% его игр, но не меньше 4.
 */
export function ciUnit(i: number, games: number): number {
  const B = Math.max(4, Math.round(games * 0.4));
  return i <= B ? (i * 0.4) / B : 0.4;
}

/** Получает ли ПУ компенсацию в этой игре и какую долю (п. 8.6.4). */
function ciShare(p: GamePlayerRecord, winner: GameRecord['winner']): number {
  if (!p.isFirstKilled || !isRedRole(p.role) || p.lhReason !== 'pu' || p.lhBlacks < 1) return 0;
  return winner === 'red' ? 0.5 : 1; // красные выиграли — 50%, иначе полностью
}

export function computeTable(games: GameRecord[]): { rows: TableRow[]; ciByGame: Map<string, number> } {
  const rows = new Map<string, TableRow>();
  const puRed = new Map<string, number>();

  // 1-й проход: суммы по игрокам.
  const sorted = [...games].sort((a, b) => a.date - b.date);
  for (const g of sorted) {
    for (const p of g.players) {
      const key = nickKey(p.nick);
      let row = rows.get(key);
      if (!row) {
        row = {
          key, nick: p.nick, games: 0, wins: 0, winsDonSheriff: 0, firstKilled: 0, lh: 0, extras: 0, minus: 0,
          ci: 0, sumPlus: 0, sum: 0, rating: 0, mu: 0,
          byRole: { none: 0, civilian: 0, mafia: 0, don: 0, sheriff: 0 },
        };
        rows.set(key, row);
      }
      row.nick = p.nick; // последнее написание ника
      row.games += 1;
      const win = isWin(p, g.winner);
      if (win) row.wins += 1;
      if (win && (p.role === 'don' || p.role === 'sheriff')) row.winsDonSheriff += 1;
      if (p.isFirstKilled) row.firstKilled += 1;
      if (p.isFirstKilled && isRedRole(p.role)) puRed.set(key, (puRed.get(key) ?? 0) + 1);
      const extra = effectiveExtra(p, g.winner);
      row.extras += extra;
      row.lh += p.lh;
      row.minus += p.minus;
      row.byRole[p.role] += extra + p.lh;
    }
  }

  // 2-й проход: Ci на дистанции.
  const ciByGame = new Map<string, number>();
  for (const g of sorted) {
    for (const p of g.players) {
      const share = ciShare(p, g.winner);
      if (!share) continue;
      const row = rows.get(nickKey(p.nick))!;
      const ci = round3(ciUnit(puRed.get(row.key) ?? 0, row.games) * share);
      ciByGame.set(`${g.id}:${p.seat}`, ci);
      row.ci += ci;
    }
  }

  for (const row of rows.values()) {
    row.extras = round3(row.extras);
    row.lh = round3(row.lh);
    row.minus = round3(row.minus);
    row.ci = round3(row.ci);
    row.sumPlus = round3(row.extras + row.lh - row.minus);
    row.sum = round3(row.wins + row.sumPlus + row.ci);
    row.rating = row.games ? round3((row.sum * row.wins) / row.games) : 0;
    row.mu = row.games ? Math.round((row.sum / row.games) * 10000) / 10000 : 0;
  }

  return { rows: [...rows.values()], ciByGame };
}

/**
 * Сортировка по умолчанию — по Р.; при равенстве баллов (п. 8.7):
 * допы → победы → победы Доном/Шерифом → число раз ПУ.
 */
export function compareRows(a: TableRow, b: TableRow): number {
  return (
    b.rating - a.rating ||
    b.sum - a.sum ||
    b.sumPlus - a.sumPlus ||
    b.wins - a.wins ||
    b.winsDonSheriff - a.winsDonSheriff ||
    b.firstKilled - a.firstKilled
  );
}

/** Итоговый балл игрока в игре — для карточки. */
export function gameScore(g: GameRecord, p: GamePlayerRecord, ci = 0): number {
  return round3((isWin(p, g.winner) ? 1 : 0) + effectiveExtra(p, g.winner) + p.lh - p.minus + ci);
}

export interface Nomination {
  title: string;
  nick: string | null;
  value: number;
}

/** Номинации — по сумме допов (с ЛХ) на конкретной карте; MVP — по всем картам. */
export function computeNominations(rows: TableRow[]): Nomination[] {
  const best = (title: string, value: (r: TableRow) => number): Nomination => {
    let top: TableRow | null = null;
    for (const r of rows) if (value(r) > 0 && (!top || value(r) > value(top))) top = r;
    return { title, nick: top?.nick ?? null, value: top ? round3(value(top)) : 0 };
  };
  return [
    best('MVP', (r) => r.extras + r.lh),
    best('Лучший шериф', (r) => r.byRole.sheriff),
    best('Лучший дон', (r) => r.byRole.don),
    best('Лучший красный', (r) => r.byRole.civilian),
    best('Лучший чёрный', (r) => r.byRole.mafia),
  ];
}
