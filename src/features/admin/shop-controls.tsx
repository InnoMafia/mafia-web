import { useEffect, useRef, type ReactNode } from 'react'
import { X } from '@/components/icons'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { request } from './request'
import { categories } from '../directory/shop-api'
import { scenery } from '../directory/appearance-model'
import type { ShopSetting } from '../access/account'

export const groups = {
  background: 'Фоны игроков',
  club: 'Фоны клубов',
  frame: 'Рамки',
  nicknameColor: 'Цвета ника',
}
export type Group = keyof typeof groups
export function productName(id: string, shop: Record<string, ShopSetting>) {
  const [category, key] = id.split(':')
  const names: Record<string, string> =
    category === 'club'
      ? scenery
      : categories[category as keyof typeof categories]?.names
  return shop[id]?.title || names?.[key] || key
}

export function Tabs<T extends string>({
  options,
  active,
  change,
}: {
  options: Record<T, string>
  active: T
  change: (key: T) => void
}) {
  return (
    <div className="store-tabs">
      {(Object.keys(options) as T[]).map((key) => (
        <button
          type="button"
          key={key}
          aria-pressed={key === active}
          onClick={() => change(key)}
        >
          {options[key]}
        </button>
      ))}
    </div>
  )
}

export function StoreDialog({
  title,
  children,
  close,
  busy,
}: {
  title: string
  children: ReactNode
  close: () => void
  busy: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="dir-dialog store-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="admin-row">
        <h2>{title}</h2>
        <button
          type="button"
          disabled={busy}
          onClick={close}
          aria-label="Закрыть"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function useShopChange(done: () => void) {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSuccess: async () => {
      await Promise.all(
        [
          'account',
          'wallets',
          'walletHistory',
          'shop',
          'treasury',
          'admin',
        ].map((key) => cache.invalidateQueries({ queryKey: [key] })),
      )
      done()
    },
  })
}
