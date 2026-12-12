import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import s from './ui.module.css';

type Variant = 'default' | 'primary' | 'soft' | 'danger' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  /** Подсветка выбранного состояния (для переключателей). */
  active?: boolean;
  icon?: ReactNode;
  /** Кнопка только с иконкой — обязательно передайте aria-label. */
  iconOnly?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'default', size = 'md', active, icon, iconOnly, block, className, children, type = 'button', ...rest },
  ref,
) {
  const cls = [
    s.btn,
    variant !== 'default' && s[variant],
    size === 'sm' && s.sm,
    size === 'lg' && s.lg,
    active && s.active,
    iconOnly && s.iconOnly,
    block && s.block,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      {icon}
      {!iconOnly && children}
    </button>
  );
});
