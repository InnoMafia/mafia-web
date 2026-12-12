import type { DbAction, DbState } from './types';

export const DB_STORAGE_KEY = 'mafia-db:v1';
const DEFAULT_TOURNAMENT_ID = 'main';

export function createDb(now = Date.now()): DbState {
  return {
    version: 1,
    tournaments: [{ id: DEFAULT_TOURNAMENT_ID, name: 'Основной турнир', createdAt: now }],
    activeTournamentId: DEFAULT_TOURNAMENT_ID,
    games: [],
    playerNames: [],
    judge: '',
  };
}

/** Проверка данных из localStorage или файла импорта. */
export function hydrateDb(raw: unknown): DbState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<DbState>;
  if (s.version !== 1 || !Array.isArray(s.tournaments) || !s.tournaments.length || !Array.isArray(s.games)) return null;
  const base = createDb();
  const activeTournamentId = s.tournaments.some((t) => t.id === s.activeTournamentId)
    ? (s.activeTournamentId as string)
    : s.tournaments[0].id;
  return {
    ...base,
    ...s,
    activeTournamentId,
    playerNames: Array.isArray(s.playerNames) ? s.playerNames : [],
    judge: typeof s.judge === 'string' ? s.judge : '',
  } as DbState;
}

/** Ключ игрока: без регистра и лишних пробелов, чтобы «Крыша» и «крыша » были одним человеком. */
export const nickKey = (nick: string) => nick.trim().replace(/\s+/g, ' ').toLowerCase();

function mergeNames(list: string[], names: string[]): string[] {
  const keys = new Set(list.map(nickKey));
  const next = [...list];
  for (const n of names) {
    const name = n.trim().replace(/\s+/g, ' ');
    if (!name || /^Игрок \d+$/.test(name) || keys.has(nickKey(name))) continue;
    keys.add(nickKey(name));
    next.push(name);
  }
  return next.sort((a, b) => a.localeCompare(b, 'ru'));
}

export function dbReducer(state: DbState, action: DbAction): DbState {
  switch (action.type) {
    case 'ADD_TOURNAMENT': {
      const name = action.name.trim() || 'Новый турнир';
      return {
        ...state,
        tournaments: [...state.tournaments, { id: action.id, name, createdAt: action.now }],
        activeTournamentId: action.id,
      };
    }

    case 'RENAME_TOURNAMENT':
      return {
        ...state,
        tournaments: state.tournaments.map((t) => (t.id === action.id ? { ...t, name: action.name.trim() || t.name } : t)),
      };

    case 'DELETE_TOURNAMENT': {
      // Удаляем только пустой турнир и только если он не последний.
      if (state.tournaments.length <= 1 || state.games.some((g) => g.tournamentId === action.id)) return state;
      const tournaments = state.tournaments.filter((t) => t.id !== action.id);
      return {
        ...state,
        tournaments,
        activeTournamentId: state.activeTournamentId === action.id ? tournaments[0].id : state.activeTournamentId,
      };
    }

    case 'SET_ACTIVE_TOURNAMENT':
      return state.tournaments.some((t) => t.id === action.id) ? { ...state, activeTournamentId: action.id } : state;

    case 'ADD_GAME': {
      const inTournament = state.games.filter((g) => g.tournamentId === action.game.tournamentId);
      const number = inTournament.reduce((max, g) => Math.max(max, g.number), 0) + 1;
      return {
        ...state,
        games: [...state.games, { ...action.game, number }],
        playerNames: mergeNames(state.playerNames, action.game.players.map((p) => p.nick)),
        judge: action.game.judge || state.judge,
      };
    }

    case 'UPDATE_GAME':
      return {
        ...state,
        games: state.games.map((g) => (g.id === action.id ? { ...g, ...action.patch } : g)),
        playerNames: action.patch.players
          ? mergeNames(state.playerNames, action.patch.players.map((p) => p.nick))
          : state.playerNames,
      };

    case 'DELETE_GAME':
      return { ...state, games: state.games.filter((g) => g.id !== action.id) };

    case 'ADD_PLAYER_NAMES':
      return { ...state, playerNames: mergeNames(state.playerNames, action.names) };

    case 'REMOVE_PLAYER_NAME':
      return { ...state, playerNames: state.playerNames.filter((n) => nickKey(n) !== nickKey(action.name)) };

    case 'SET_JUDGE':
      return { ...state, judge: action.judge };

    case 'IMPORT':
      return action.state;

    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}
