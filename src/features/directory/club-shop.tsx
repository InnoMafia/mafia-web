import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Coins, Palette } from '@/components/icons'
import { z } from 'zod'
import { useAccount } from '../access/account'
import { client } from '../games/game-api'
import { type Club, clubStyle, fmt } from './api'
import { ClubArtwork, clubThemes } from './club-artwork'
import { Panel, ClubMark } from './cards'
import './club-shop.css'

export const offer = z.object({
  key: clubStyle,
  price: z.int().nonnegative(),
  owned: z.boolean(),
  active: z.boolean(),
})
type Offer = z.infer<typeof offer>
function Sample({ club, style }: { club: Club; style: Offer['key'] }) {
  return (
    <div className="club-sample">
      <ClubArtwork style={style} />
      <ClubMark club={club} />
      <div>
        <strong>{club.name}</strong>
        <span className="club-alias">@{club.alias}</span>
      </div>
    </div>
  )
}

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
  const [selection, setSelection] = useState<Offer>()
  const change = useMutation({
    mutationFn: async (item: Offer) => {
      const response = await client.POST('/api/v1/clubs/{id}/style', {
        params: { path: { id: club.id } },
        body: { style: item.key, confirmedPrice: item.owned ? 0 : item.price },
      })
      if (!response.response.ok) {
        if (response.response.status === 403)
          throw Error('Менять оформление может только руководитель клуба.')
        throw Error('Не удалось применить оформление. Проверьте баланс и цену.')
      }
    },
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['treasury', club.id] }),
        cache.invalidateQueries({ queryKey: ['directory'] }),
      ])
    },
  })
  const busy = change.isPending
  function apply(item: Offer) {
    if (busy) return
    change.reset()
    if (item.owned) change.mutate(item)
    else {
      setSelection(item)
      dialog.current?.showModal()
    }
  }
  return (
    <Panel title="Оформление клуба" icon={Palette}>
      <div className="club-shop">
        {items
          .filter((item) => item.key !== 'none')
          .map((item) => {
            const price = item.price
            const enough = item.owned || price <= balance
            return (
              <article
                key={item.key}
                className="club-offer"
                data-active={item.active}
              >
                <Sample club={club} style={item.key} />
                <div className="club-offer-row">
                  <div>
                    <h3>{clubThemes[item.key].title}</h3>
                    {!item.owned && (
                      <span className="club-price">
                        <Coins size={15} aria-hidden />
                        {fmt(price)}
                      </span>
                    )}
                  </div>
                  {item.active ? (
                    <span className="club-chosen">
                      <Check size={16} />
                      Выбрано
                    </span>
                  ) : owner ? (
                    <button
                      type="button"
                      className="dir-edit"
                      aria-label={
                        (item.owned ? 'Применить ' : 'Купить ') +
                        clubThemes[item.key].title
                      }
                      disabled={!enough || busy}
                      onClick={() => apply(item)}
                    >
                      {item.owned
                        ? 'Применить'
                        : enough
                          ? 'Купить'
                          : 'Не хватает ' + fmt(price - balance)}
                    </button>
                  ) : item.owned ? (
                    <span>Куплено</span>
                  ) : null}
                </div>
              </article>
            )
          })}
      </div>
      {owner &&
        items
          .filter((item) => item.key === 'none' && !item.active)
          .map((item) => (
            <button
              key={item.key}
              className="club-remove-style"
              disabled={busy}
              type="button"
              onClick={() => apply(item)}
            >
              Снять оформление
            </button>
          ))}
      {!owner && (
        <p className="club-shop-note">
          Оформление выбирает руководитель клуба.
        </p>
      )}
      {change.isError && (
        <p role="alert" className="club-shop-note">
          {change.error.message}
        </p>
      )}
      <dialog
        ref={dialog}
        className="dir-dialog"
        aria-label="Покупка оформления"
      >
        {selection && (
          <form
            className="dir-form"
            onSubmit={(event) => {
              event.preventDefault()
              dialog.current?.close()
              change.mutate(selection)
            }}
          >
            <h2>Купить «{clubThemes[selection.key].title}»?</h2>
            <Sample club={club} style={selection.key} />
            <p>
              Спишем {fmt(selection.price)} поинтов из казны клуба. Останется{' '}
              {fmt(balance - selection.price)}. Оформление можно будет менять
              бесплатно.
            </p>
            <div className="account-actions">
              <button
                type="button"
                className="dir-edit"
                onClick={() => dialog.current?.close()}
              >
                Отмена
              </button>
              <button
                className="app-primary"
                type="submit"
                disabled={busy || balance < selection.price}
              >
                Купить и применить
              </button>
            </div>
          </form>
        )}
      </dialog>
    </Panel>
  )
}
