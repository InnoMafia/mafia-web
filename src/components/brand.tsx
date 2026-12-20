import type { MouseEventHandler } from 'react'
import logo from '@/assets/inno-mafia.svg'

export function Brand({
  onClick,
}: {
  onClick?: MouseEventHandler<HTMLAnchorElement>
}) {
  return (
    <a
      className="app-brand"
      href="/"
      aria-label="Inno mafia — на главную"
      onClick={onClick}
    >
      <img src={logo} width="696" height="480" alt="Inno mafia" />
    </a>
  )
}
