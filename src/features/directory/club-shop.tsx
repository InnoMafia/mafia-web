import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Coins, ShoppingBag, X } from '@/components/icons'
import { z } from 'zod'
import { useAccount } from '../access/account'
import { client } from '../games/game-api'
import { type Club, clubStyle, fmt } from './api'
import { scenery } from './appearance-model'
import { ClubArtwork } from './club-artwork'
import { Panel, ClubMark } from './cards'
import { ShopTile, points } from './shop-tile'
import './club-shop.css'

export const offer = z.object({
  key: clubStyle,
  price: z.int().nonnegative(),
  owned: z.boolean(),
  active: z.boolean(),
})
const clubNames: Record<string, string> = scenery
type Offer = z.infer<typeof offer>
export function ClubShop({
  club,
  items,
  balance,
}: {
  club: Club
  items: Offer[]
  balance: number
}) {
  const account = useAccount()
  const owner = !!account.id && account.id === club.ownerId
  const cache = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState<Offer>()
  const change = useMutation({
    mutationFn: async (item: Offer) => {
      const response = await client.POST('/api/v1/clubs/{id}/style', {
        params: { path: { id: club.id } },
        body: { style: item.key, confirmedPrice: item.owned ? 0 : item.price },
      })
      if (!response.response.ok)
        throw Error(
          response.response.status === 403
            ? 'Менять оформление может только руководитель клуба.'
            : 'Не удалось применить оформление. Проверьте баланс и цену.',
        )
    },
    onSuccess: () => dialog.current?.close(),
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['treasury', club.id] }),
        cache.invalidateQueries({ queryKey: ['directory'] }),
      ])
    },
  })
  const removed = (i: Offer) => account.shop['club:' + i.key]?.deleted
  const archived = items.filter((i) => i.owned && removed(i))
  const grid = (offers: Offer[]) => (
    <div className="club-shop shop-grid">
      {offers.map((item) =>
        item.key === 'none' ? null : (
          <ShopTile
            key={item.key}
            name={
              account.shop['club:' + item.key]?.title || clubNames[item.key]
            }
            price={item.price}
            owned={item.owned}
            active={item.active}
            open={() => {
              change.reset()
              select(item)
              dialog.current?.showModal()
            }}
          >
            <span
              className="shop-art look-thumb"
              data-background={item.key}
              data-club-art=""
            />
          </ShopTile>
        ),
      )}
    </div>
  )
  const clear = items.find((i) => i.key === 'none')
  const selection = selected
  const cost = selection && !selection.owned ? selection.price : 0
  return (
    <Panel
      title="Магазин"
      icon={ShoppingBag}
      action={
        <div className="treasury-balance">
          <span>Баланс</span>
          <Coins size={20} />
          <strong>{fmt(balance)}</strong>
        </div>
      }
    >
      {grid(items.filter((i) => !removed(i)))}
      {archived.length > 0 && (
        <details className="club-archive">
          <summary>Купленные фоны вне продажи</summary>
          {grid(archived)}
        </details>
      )}
      <dialog
        ref={dialog}
        className="dir-dialog shop-modal"
        aria-labelledby="club-style-name"
      >
        {selection && selection.key !== 'none' && (
          <div className="shop-dialog-body">
            <div className="shop-line">
              <h2 id="club-style-name">
                {account.shop['club:' + selection.key]?.title ||
                  clubNames[selection.key]}
              </h2>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => dialog.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
            <div className="club-sample">
              <ClubArtwork style={selection.key} />
              <ClubMark club={club} />
              <div>
                <strong>{club.name}</strong>
                <span className="club-alias">@{club.alias}</span>
              </div>
            </div>
            {cost > 0 && (
              <div className="shop-line shop-total">
                <span>Стоимость</span>
                <strong className="shop-price">
                  <Coins size={19} />
                  {fmt(cost)}
                </strong>
              </div>
            )}
            {owner && cost > 0 && (
              <p>
                {cost > balance
                  ? 'Не хватает ' + points(cost - balance)
                  : 'В казне останется ' + points(balance - cost)}
              </p>
            )}
            {change.isError && <p role="alert">{change.error.message}</p>}
            {owner && (!selection.active || clear) ? (
              <button
                type="button"
                className={selection.active ? 'dir-edit' : 'app-primary'}
                disabled={change.isPending || cost > balance}
                onClick={() => {
                  const target = selection.active ? clear : selection
                  if (target) change.mutate(target)
                }}
              >
                {selection.active
                  ? 'Снять фон'
                  : selection.owned
                    ? 'Применить'
                    : 'Купить и применить'}
              </button>
            ) : selection.active ? (
              <span className="shop-owned">
                <Check size={16} />
                Выбрано
              </span>
            ) : (
              <p>Оформление выбирает руководитель клуба.</p>
            )}
          </div>
        )}
      </dialog>
    </Panel>
  )
}
