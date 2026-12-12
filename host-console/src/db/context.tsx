import { createContext, useContext, useMemo, type Dispatch, type ReactNode } from 'react';
import { useLocalStorageReducer } from '../hooks/useLocalStorageReducer';
import { createDb, dbReducer, DB_STORAGE_KEY, hydrateDb } from './dbReducer';
import type { DbAction, DbState } from './types';

interface DbContextValue {
  db: DbState;
  dbDispatch: Dispatch<DbAction>;
}

const DbContext = createContext<DbContextValue | null>(null);

/** Хранилище игр и турниров (отдельно от состояния текущей игры). */
export function DbProvider({ children }: { children: ReactNode }) {
  const [db, dbDispatch] = useLocalStorageReducer(DB_STORAGE_KEY, dbReducer, () => createDb(), hydrateDb);
  const value = useMemo(() => ({ db, dbDispatch }), [db, dbDispatch]);
  return <DbContext.Provider value={value}>{children}</DbContext.Provider>;
}

export function useDb(): DbContextValue {
  const ctx = useContext(DbContext);
  if (!ctx) throw new Error('useDb должен вызываться внутри <DbProvider>');
  return ctx;
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
