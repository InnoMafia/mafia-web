import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AppNav } from '@/components/app-nav'
import { Check, Coins, Palette, X } from '@/components/icons'
import { InfoHint } from '@/components/info-hint'
import { ShopTile, points } from './shop-tile'
import { useAccountQuery, useAccount } from '../access/account'
import { client } from '../games/game-api'
import { fmt, useDirectory, type Profile } from './api'
import { appearanceSchema } from './appearance-model'
import { PlayerAvatar, PlayerProfileCard } from './player-card'
import { categories, usePlayerShop, type ShopItem, type Shop } from './shop-api'

function useItemName(item: ShopItem) {
  const names: Record<string, string> = categories[item.category].names
  return (
    useAccount().shop[item.category + ':' + item.key]?.title || names[item.key]
  )
}
function preview(player: Profile, item: ShopItem) {
  return {
    ...player,
    appearance: appearanceSchema.parse({
      ...player.appearance,
      [item.category]: item.key,
    }),
  }
}
function PlayerOffer({
  item,
  player,
  open,
}: {
  item: ShopItem
  player: Profile
  open: () => void
}) {
  const name = useItemName(item)
  const active = player.appearance[item.category] === item.key
  return (
    <ShopTile
      name={name}
      price={item.price}
      owned={item.owned}
      active={active}
      open={open}
    >
      {item.category === 'background' ? (
        <span className="shop-art look-thumb" data-background={item.key} />
      ) : item.category === 'frame' ? (
        <span className="shop-sample">
          <PlayerAvatar player={preview(player, item)} className="dir-icon" />
        </span>
      ) : (
        <span className="shop-sample">
          <strong aria-hidden data-nick={item.key}>
            {player.name}
          </strong>
        </span>
      )}
    </ShopTile>
  )
}

function TryOn({
  player,
  item,
  shop,
  close,
}: {
  player: Profile
  item: ShopItem
  shop: Shop
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const cache = useQueryClient()
  const name = useItemName(item)
  const selected = player.appearance[item.category] === item.key
  const price = item.owned ? 0 : item.price
  const missing =
    price > 0 ? Math.max(0, price + shop.shortfall - shop.balance) : 0
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const apply = useMutation({
    mutationFn: async () => {
      const result = await client.POST('/api/v1/shop', {
        body: { category: item.category, key: item.key, confirmedPrice: price },
      })
      if (!result.response.ok)
        throw Error('Не удалось применить оформление. Проверьте цену и баланс.')
    },
    onSettled: async () => {
      await Promise.all(
        ['account', 'directory', 'shop'].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      )
    },
    onSuccess: () => ref.current?.close(),
  })
  return (
    <dialog
      ref={ref}
      aria-labelledby="shop-item"
      className="dir-dialog shop-modal"
      onClose={close}
    >
      <div className="shop-dialog-body">
        <div className="shop-line">
          <h2 id="shop-item">{name}</h2>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={() => ref.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <PlayerProfileCard preview player={preview(player, item)} />
        {price > 0 && (
          <div className="shop-line shop-total">
            <span>Стоимость</span>
            <strong className="shop-price">
              <Coins size={19} />
              {fmt(price)}
            </strong>
          </div>
        )}
        {price > 0 && (
          <p>
            {missing
              ? 'Не хватает ' + points(missing)
              : 'После покупки останется ' + points(shop.balance - price)}
          </p>
        )}
        {apply.isError && <p role="alert">{apply.error.message}</p>}
        {selected ? (
          <div className="shop-owned">
            <Check size={17} />
            Выбрано
          </div>
        ) : (
          <button
            className="app-primary"
            disabled={missing > 0 || apply.isPending}
            type="button"
            onClick={() => apply.mutate()}
          >
            {apply.isPending
              ? 'Применяем…'
              : item.owned
                ? 'Применить'
                : 'Купить и применить'}
          </button>
        )}
      </div>
    </dialog>
  )
}

function Catalog({ player, shop }: { player: Profile; shop: Shop }) {
  const settings = useAccount().shop
  const visible = shop.items.filter(
    (item) => !settings[item.category + ':' + item.key]?.deleted,
  )

  const [selected, select] = useState<ShopItem>()
  return (
    <>
      <div className="shop-line shop-head">
        <h1>Магазин</h1>
        <a
          className="shop-looks"
          href={'/players/' + player.alias + '/settings#appearance'}
        >
          <Palette size={18} />
          Моё оформление
        </a>
        <div className="shop-wallet">
          <span
            className="shop-price"
            aria-label={'Ваш баланс, ' + points(shop.balance)}
          >
            <Coins size={22} />
            {fmt(shop.balance)}
          </span>
          <InfoHint label="Как получить поинты">
            В зачётных играх Elo победа приносит {points(shop.pointsPerWin)}, а
            каждые 0,1 допа — 1 поинт при любом исходе. Штрафы не уменьшают
            начисление.
          </InfoHint>
        </div>
      </div>
      {shop.shortfall > 0 && (
        <p>
          До пополнения баланса осталось компенсировать {points(shop.shortfall)}{' '}
          за пересчитанные игры.
        </p>
      )}
      {!visible.length && <p>Пока нет товаров</p>}
      {Object.entries(categories)
        .filter(([category]) => visible.some((i) => i.category === category))
        .map(([category, { title }]) => (
          <section key={category} aria-label={title} data-section={category}>
            <h2>{title}</h2>
            <div className="shop-grid">
              {visible
                .filter((item) => item.category === category)
                .map((item) => (
                  <PlayerOffer
                    key={item.key}
                    player={player}
                    item={item}
                    open={() => select(item)}
                  />
                ))}
            </div>
          </section>
        ))}
      {selected && (
        <TryOn
          item={selected}
          player={player}
          shop={shop}
          close={() => select(undefined)}
        />
      )}
    </>
  )
}

export default function ShopPage() {
  const account = useAccountQuery()
  const id = account.data?.id ?? ''
  const directory = useDirectory()
  const shop = usePlayerShop(id)
  const player = directory.data?.players.find((p) => p.id === id)
  return (
    <div className="app-shell">
      <AppNav />
      <main className="player-shop">
        {account.isPending ? (
          <p role="status">Загрузка…</p>
        ) : !id && !account.isError ? (
          <div className="dir-empty">
            <a className="dir-edit" href="/login?from=shop">
              Войти в магазин
            </a>
          </div>
        ) : player && shop.data ? (
          <Catalog player={player} shop={shop.data} />
        ) : account.isError ||
          shop.isError ||
          directory.isError ||
          (!directory.isPending && !player) ? (
          <div className="dir-empty" role="alert">
            Не удалось загрузить магазин.{' '}
            <button className="dir-edit" onClick={() => location.reload()}>
              Повторить
            </button>
          </div>
        ) : (
          <p role="status">Загрузка магазина…</p>
        )}
      </main>
    </div>
  )
}
