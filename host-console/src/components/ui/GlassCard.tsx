import type { CSSProperties, ReactNode } from 'react';
import s from './ui.module.css';

interface GlassCardProps {
  title?: ReactNode;
  /** Градиентный заголовок с эффектом shimmer. */
  shimmer?: boolean;
  /** Элементы справа от заголовка. */
  actions?: ReactNode;
  /** Задержка анимации появления, мс. */
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  'aria-label'?: string;
}

/** Стеклянная панель с необязательным заголовком. */
export function GlassCard({ title, shimmer, actions, delay = 0, className, style, children, ...rest }: GlassCardProps) {
  return (
    <section
      className={[s.card, className].filter(Boolean).join(' ')}
      style={{ animationDelay: `${delay}ms`, ...style }}
      aria-label={rest['aria-label']}
    >
      {(title || actions) && (
        <div className={s.cardHead}>
          {title && <h2 className={[s.cardTitle, shimmer ? 'shimmer' : ''].join(' ')}>{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export const cardLabelClass = s.label;
