import s from './ui.module.css';

interface BadgeProps {
  number: number;
  current?: boolean;
  small?: boolean;
  /** Если задан — бейдж становится кнопкой. */
  onClick?: () => void;
  label?: string;
}

/** Номерной бейдж игрока. */
export function Badge({ number, current, small, onClick, label }: BadgeProps) {
  const cls = [s.badge, small && s.badgeSm, current && s.badgeCurrent].filter(Boolean).join(' ');
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} aria-label={label} title={label}>
        {number}
      </button>
    );
  }
  return (
    <span className={cls} aria-label={label}>
      {number}
    </span>
  );
}
