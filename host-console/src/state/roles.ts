import type { Player, Role } from './types';

export const ROLE_LABELS: Record<Role, string> = {
  none: 'Не назначена',
  civilian: 'Мирный',
  mafia: 'Мафия',
  don: 'Дон',
  sheriff: 'Шериф',
};

/** Цвет точки-индикатора роли. */
export const ROLE_COLORS: Record<Role, string> = {
  none: '#5b6274',
  civilian: '#cbd5e1',
  mafia: '#f87171',
  don: '#fb923c',
  sheriff: '#22d3ee',
};

/** Роли, доступные для выбора в выпадающем списке (порядок важен). */
export const SELECTABLE_ROLES: Role[] = ['civilian', 'mafia', 'don', 'sheriff'];

/** Сколько ключевых ролей должно быть в игре. */
export const ROLE_LIMITS: Partial<Record<Role, number>> = {
  mafia: 2,
  don: 1,
  sheriff: 1,
};

export function countRoles(players: Player[]): Record<Role, number> {
  const counts: Record<Role, number> = { none: 0, civilian: 0, mafia: 0, don: 0, sheriff: 0 };
  for (const p of players) counts[p.role] += 1;
  return counts;
}

/** Чёрная роль — мафия или дон. */
export const isBlack = (role: Role) => role === 'mafia' || role === 'don';
