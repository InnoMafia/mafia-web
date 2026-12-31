import type { ComponentProps } from 'react'
import { Plus } from './icons'

export function CreateButton({
  children,
  className = '',
  type = 'button',
  ...props
}: ComponentProps<'button'>) {
  return (
    <button
      type={type}
      className={'app-primary app-create ' + className}
      {...props}
    >
      <Plus weight="bold" size={18} aria-hidden="true" />
      <span>{children}</span>
    </button>
  )
}
