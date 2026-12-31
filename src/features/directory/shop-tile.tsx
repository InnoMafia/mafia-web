import type { ReactNode } from 'react'
import { Check, Coins } from '@/components/icons'
import { quantity } from '@/lib/quantity'
import { fmt } from './api'
import './player-shop.css'

export const points = (n: number) => quantity(n, 'поинт', 'поинта', 'поинтов')

export function ShopTile({
  name,
  price,
  owned,
  active,
  open,
  children,
}: {
  name: string
  price: number
  owned: boolean
  active: boolean
  open: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="shop-tile app-panel"
      onClick={open}
      aria-haspopup="dialog"
      data-active={active}
    >
      {children}
      <span className="shop-caption">
        <b>{name}</b>
        {owned ? (
          <span className="shop-owned">
            <Check size={16} />
            {active ? 'Выбрано' : 'Куплено'}
          </span>
        ) : (
          <span className="shop-price" aria-label={points(price)}>
            <Coins size={17} />
            {fmt(price)}
          </span>
        )}
      </span>
    </button>
  )
}
