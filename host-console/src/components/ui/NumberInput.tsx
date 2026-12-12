import { useEffect, useState, type KeyboardEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import s from './ui.module.css';

interface NumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** Показать кнопки «−» слева и «+» справа. */
  steppers?: boolean;
  'aria-label': string;
  title?: string;
  disabled?: boolean;
  className?: string;
}

const decimalsOf = (step: number) => (String(step).split('.')[1] ?? '').length;

/**
 * Числовое поле с ручным вводом и валидацией.
 * Пока поле в фокусе, можно печатать что угодно (в том числе «1,» или пусто);
 * значение применяется по Enter или потере фокуса — с ограничением
 * диапазоном и округлением до шага. Неверный ввод откатывается.
 */
export function NumberInput({
  value, onChange, min, max, step = 1, steppers, disabled, className, title, ...aria
}: NumberInputProps) {
  const decimals = decimalsOf(step);
  const format = (v: number) => v.toFixed(decimals);
  const [draft, setDraft] = useState(format(value));
  const [focused, setFocused] = useState(false);

  // Синхронизация с внешним значением, когда пользователь не редактирует.
  useEffect(() => {
    if (!focused) setDraft(format(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused, decimals]);

  const normalize = (v: number) => {
    const clamped = Math.min(max, Math.max(min, v));
    const factor = 10 ** decimals;
    return Math.round(clamped * factor) / factor;
  };

  const commit = () => {
    const parsed = parseFloat(draft.replace(',', '.'));
    if (Number.isNaN(parsed)) {
      setDraft(format(value));
      return;
    }
    const next = normalize(parsed);
    setDraft(format(next));
    if (next !== value) onChange(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    if (e.key === 'Escape') {
      setDraft(format(value));
      (e.target as HTMLInputElement).blur();
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = normalize(value + (e.key === 'ArrowUp' ? step : -step));
      onChange(next);
      setDraft(format(next));
    }
  };

  const input = (
    <input
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      className={[s.field, s.number, !steppers && className].filter(Boolean).join(' ')}
      value={draft}
      disabled={disabled}
      title={title}
      aria-label={aria['aria-label']}
      aria-valuemin={min}
      aria-valuemax={max}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onBlur={() => {
        setFocused(false);
        commit();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={onKeyDown}
    />
  );

  if (!steppers) return input;

  return (
    <div className={[s.stepper, className].filter(Boolean).join(' ')} title={title}>
      <button
        type="button"
        className={s.stepBtn}
        aria-label={`${aria['aria-label']}: уменьшить`}
        disabled={disabled || value <= min}
        onClick={() => onChange(normalize(value - step))}
      >
        <Minus size={14} />
      </button>
      {input}
      <button
        type="button"
        className={s.stepBtn}
        aria-label={`${aria['aria-label']}: увеличить`}
        disabled={disabled || value >= max}
        onClick={() => onChange(normalize(value + step))}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
