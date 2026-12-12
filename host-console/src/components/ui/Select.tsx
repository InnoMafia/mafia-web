import { ChevronDown } from 'lucide-react';
import s from './ui.module.css';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  'aria-label': string;
  /** Цветная точка слева (например, цвет роли). */
  dotColor?: string;
  disabled?: boolean;
  className?: string;
  title?: string;
}

/**
 * Стилизованный нативный <select>: полностью доступен с клавиатуры
 * и экранных дикторов, на Windows открывает системный список в тёмной теме.
 */
export function Select({ value, options, onChange, dotColor, disabled, className, title, ...aria }: SelectProps) {
  return (
    <div className={[s.selectWrap, dotColor && s.withDot, className].filter(Boolean).join(' ')} title={title}>
      {dotColor && <span className={s.selectDot} style={{ background: dotColor }} aria-hidden="true" />}
      <select
        className={s.field}
        value={value}
        disabled={disabled}
        aria-label={aria['aria-label']}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className={s.chevron} aria-hidden="true" />
    </div>
  );
}
