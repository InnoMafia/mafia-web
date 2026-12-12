import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Timer as TimerIcon } from 'lucide-react';
import { useGame } from '../state/context';
import type { TimerDuration } from '../state/types';
import { GlassCard, cardLabelClass } from './ui/GlassCard';
import { Button } from './ui/Button';
import s from './Timer.module.css';

const SIZE = 236;
const STROKE = 14;
const R = (SIZE - STROKE) / 2 - 4;
const CIRC = 2 * Math.PI * R;
/** 60 — речь, 30 — оправдание при делении, 20 — ЛХ. */
const DURATIONS: TimerDuration[] = [60, 30, 20];

const fmt = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

/** Круговой таймер речи: дуга убывает вместе с оставшимся временем. */
export function Timer() {
  const { state, dispatch } = useGame();
  const { duration, remaining, isRunning, endedCount } = state.timer;
  const progress = duration > 0 ? Math.min(1, remaining / duration) : 0;
  const threeFouls = state.players[state.currentPlayerIndex]?.fouls === 3;

  // Короткая вспышка, когда время вышло (но не при первой загрузке).
  const [flash, setFlash] = useState(false);
  // Сравниваем с прошлым значением, чтобы не мигать при загрузке (и при двойном вызове в StrictMode).
  const prevEnded = useRef(endedCount);
  useEffect(() => {
    if (endedCount === prevEnded.current) return;
    prevEnded.current = endedCount;
    setFlash(true);
    const t = window.setTimeout(() => setFlash(false), 900);
    return () => window.clearTimeout(t);
  }, [endedCount]);

  const urgent = isRunning && remaining <= 10;

  return (
    <GlassCard
      className={[s.card, flash && s.flash].filter(Boolean).join(' ')}
      aria-label="Таймер речи"
      delay={60}
    >
      <div className={s.head}>
        <span className={cardLabelClass}>Таймер речи</span>
        <TimerIcon size={16} color="var(--muted)" aria-hidden="true" />
      </div>

      <div className={[s.ring, isRunning && s.running, urgent && s.urgent].filter(Boolean).join(' ')}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <defs>
            <linearGradient id="timerArc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--a1)" />
              <stop offset="0.55" stopColor="var(--a2)" />
              <stop offset="1" stopColor="var(--a3)" />
            </linearGradient>
          </defs>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={STROKE} />
          <circle
            className={s.arc}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="url(#timerArc)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - progress)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </svg>
        <div className={s.center}>
          <div className={`mono ${s.time}`} role="timer" aria-live="off">
            {fmt(remaining)}
          </div>
          <div className={s.sub}>{threeFouls ? '3 фола — 30 сек' : isRunning ? 'идёт отсчёт' : `из ${duration} сек`}</div>
        </div>
      </div>

      <div className={s.segmented} role="radiogroup" aria-label="Длительность речи">
        {DURATIONS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={duration === d}
            className={duration === d ? s.segActive : s.seg}
            onClick={() => dispatch({ type: 'TIMER_SET_DURATION', duration: d })}
          >
            {d} сек
          </button>
        ))}
      </div>

      <div className={s.controls}>
        <Button
          variant="primary"
          icon={<Play size={16} />}
          disabled={isRunning}
          onClick={() => dispatch({ type: 'TIMER_START', now: Date.now() })}
        >
          Старт
        </Button>
        <Button
          icon={<Pause size={16} />}
          disabled={!isRunning}
          onClick={() => dispatch({ type: 'TIMER_PAUSE', now: Date.now() })}
        >
          Пауза
        </Button>
        <Button icon={<RotateCcw size={16} />} onClick={() => dispatch({ type: 'TIMER_RESET' })}>
          Сброс
        </Button>
      </div>
    </GlassCard>
  );
}
