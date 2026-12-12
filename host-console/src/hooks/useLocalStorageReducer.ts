import { useEffect, useReducer, useRef, type Dispatch, type Reducer } from 'react';

/**
 * useReducer с автосохранением в localStorage.
 *
 * - При первом рендере пытается восстановить состояние через hydrate();
 *   если данных нет или они повреждены — используется initial.
 * - Сохраняет с небольшим debounce, чтобы не писать на каждое нажатие клавиши.
 * - При закрытии вкладки сохраняет немедленно, чтобы ничего не потерять.
 */
export function useLocalStorageReducer<S, A>(
  key: string,
  reducer: Reducer<S, A>,
  initial: () => S,
  hydrate: (raw: unknown) => S | null,
  delay = 250,
): [S, Dispatch<A>] {
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const restored = hydrate(JSON.parse(raw));
        if (restored) return restored;
      }
    } catch {
      /* повреждённые данные — начинаем с чистого листа */
    }
    return initial();
  });

  const latest = useRef(state);
  latest.current = state;

  // Отложенное сохранение.
  useEffect(() => {
    const t = window.setTimeout(() => save(key, state), delay);
    return () => window.clearTimeout(t);
  }, [key, state, delay]);

  // Немедленное сохранение при уходе со страницы.
  useEffect(() => {
    const flush = () => save(key, latest.current);
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [key]);

  return [state, dispatch];
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* хранилище переполнено или недоступно — игнорируем */
  }
}
