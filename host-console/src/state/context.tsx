import { createContext, useContext, useMemo, type Dispatch, type ReactNode } from 'react';
import type { Action } from './actions';
import type { GameState } from './types';
import { gameReducer } from './reducer';
import { createInitialState, hydrateState, STORAGE_KEY } from './initialState';
import { useLocalStorageReducer } from '../hooks/useLocalStorageReducer';

/*
 * Почему useReducer + Context, а не Zustand:
 * состояние небольшое, вся логика — чистые переходы в одном редьюсере
 * (его легко тестировать), а внешняя зависимость не нужна.
 */

interface GameContextValue {
  state: GameState;
  dispatch: Dispatch<Action>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useLocalStorageReducer(STORAGE_KEY, gameReducer, createInitialState, hydrateState);
  const value = useMemo(() => ({ state, dispatch }), [state, dispatch]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame должен вызываться внутри <GameProvider>');
  return ctx;
}
