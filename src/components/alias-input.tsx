import { AtSign } from '@/components/icons'
import type { ComponentProps } from 'react'

type Props = Pick<
  ComponentProps<'input'>,
  'value' | 'aria-label' | 'aria-describedby' | 'readOnly'
> & {
  club?: boolean
  onValueChange?: (alias: string) => void
}

export function AliasInput({ club, onValueChange, ...props }: Props) {
  return (
    <span className="alias-field">
      <AtSign size={17} aria-hidden />
      <input
        {...props}
        name="alias"
        required
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        placeholder={club ? 'club_name' : 'username'}
        maxLength={25}
        pattern="[a-zA-Z0-9_]{3,24}"
        title="От 3 до 24 символов. Латиница, цифры и подчёркивание"
        onChange={(ev) => {
          const field = ev.currentTarget
          const normalized = field.value.trim().replace(/^@/, '').toLowerCase()
          if (field.value !== normalized) {
            const cursor =
              (field.selectionStart ?? field.value.length) -
              (field.value.length - normalized.length)
            field.value = normalized
            field.setSelectionRange(Math.max(0, cursor), Math.max(0, cursor))
          }
          onValueChange?.(normalized)
        }}
      />
    </span>
  )
}
