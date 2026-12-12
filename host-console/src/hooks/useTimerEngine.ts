import { useEffect } from 'react';
import { useGame } from '../state/context';

/**
 * «Двигатель» таймера. Подключается один раз в App.
 * Пока таймер запущен — тикает через setInterval (с очисткой),
 * а когда remaining доходит до 0 — отправляет TIMER_ENDED.
 */
export function useTimerEngine() {
  const { state, dispatch } = useGame();
  const { isRunning, remaining } = state.timer;

  useEffect(() => {
    if (!isRunning) return;
    const tick = () => dispatch({ type: 'TIMER_TICK', now: Date.now() });
    tick(); // сразу синхронизируемся (например, после перезагрузки)
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning, dispatch]);

  useEffect(() => {
    if (isRunning && remaining === 0) dispatch({ type: 'TIMER_ENDED' });
  }, [isRunning, remaining, dispatch]);
}
