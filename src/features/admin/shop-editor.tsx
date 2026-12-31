import { CreateButton } from '@/components/create-button'
import { useState, type CSSProperties } from 'react'
import { frameStyles, frameVars } from '../directory/appearance-model'
import { Coins, Trash2 } from '@/components/icons'
import { useAccount, type ShopSetting } from '../access/account'
import { fmt } from '../directory/api'
import {
  Tabs,
  StoreDialog,
  groups,
  type Group,
  productName,
  useShopChange,
} from './shop-controls'

async function readBanner(file: File) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error()
  const img = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.max(1500 / img.width, 500 / img.height)
    const w = img.width * scale,
      h = img.height * scale
    canvas.width = 1500
    canvas.height = 500
    const context = canvas.getContext('2d')
    if (!context) throw Error()
    context.drawImage(img, (1500 - w) / 2, (500 - h) / 2, w, h)
    return canvas.toDataURL('image/jpeg', 0.9)
  } finally {
    img.close()
  }
}

function Sample({
  id,
  color,
  image,
  reset,
  frameStyle,
}: {
  frameStyle?: string
  id: string
  color?: string
  image?: string
  reset?: boolean
}) {
  const [kind, key] = id.split(':')
  const tint = color ? { '--tint': color, '--rim': color } : {}
  return (
    <span className="store-sample" aria-hidden>
      {kind === 'frame' ? (
        <span
          className="dir-icon"
          data-frame={key}
          data-reset={reset ? '' : undefined}
          style={{ ...tint, ...frameVars(frameStyle || '') } as CSSProperties}
        >
          А
        </span>
      ) : kind === 'nicknameColor' ? (
        <strong
          data-nick={key}
          data-reset={reset ? '' : undefined}
          style={{ color: color || undefined }}
        >
          Игрок
        </strong>
      ) : key === 'custom_new' && !image ? (
        <span className="store-placeholder">Загрузите фон</span>
      ) : (
        <span
          className="store-image"
          data-background={key}
          data-club-art={kind === 'club' ? '' : undefined}
          data-reset={reset ? '' : undefined}
          style={image ? { backgroundImage: 'url(' + image + ')' } : undefined}
        />
      )}
    </span>
  )
}

type Product = ShopSetting & { id: string; name: string }
const addLabels = {
  background: 'Добавить фон',
  club: 'Добавить фон',
  frame: 'Добавить рамку',
  nicknameColor: 'Добавить цвет',
}
const prices = { background: 50, club: 500, frame: 30, nicknameColor: 10 }
function newProduct(kind: Group): Product {
  return {
    id: kind + ':custom_new',
    name: '',
    title: '',
    price: prices[kind],
    color: kind === 'frame' || kind === 'nicknameColor' ? '#7dd3fc' : '',
    frameStyle: kind === 'frame' ? 'solid' : '',
    hidden: false,
    deleted: false,
    revision: 0,
  }
}
function EditProduct({
  item,
  close,
  saved,
}: {
  item: Product
  close: () => void
  saved: () => void
}) {
  const { images } = useAccount()
  const { id } = item
  const kind = id.split(':')[0] as Group
  const creating = id.endsWith(':custom_new')
  const custom = id.includes(':custom_')
  const [frameStyle, style] = useState(item.frameStyle)
  const [confirming, confirmRemoval] = useState(false)
  const background = id.startsWith('club:') || id.startsWith('background:')
  const [name, setName] = useState(item.name)
  const [price, setPrice] = useState(String(item.price))
  const [hidden, hide] = useState(item.hidden)
  const [color, tint] = useState(item.color)
  const [image, upload] = useState('')
  const [reset, clear] = useState(false)
  const [reading, read] = useState(false)
  const [error, warn] = useState('')
  const update = useShopChange(saved)
  if (confirming || item.deleted)
    return (
      <StoreDialog
        title={item.deleted ? 'Восстановить товар?' : 'Удалить товар?'}
        close={close}
        busy={update.isPending}
      >
        <div className="store-confirm">
          <Sample id={id} />
          <b>{item.name}</b>
          <p>
            {item.deleted
              ? item.hidden
                ? 'Товар вернётся в каталог скрытым.'
                : 'Товар снова появится в продаже.'
              : 'Товар перейдёт в корзину. У владельцев останется купленное оформление.'}
          </p>
          {update.error && <p role="alert">{update.error.message}</p>}
          <button
            type="button"
            className={item.deleted ? 'app-primary' : 'store-remove'}
            disabled={update.isPending}
            onClick={() =>
              update.mutate({
                action: item.deleted ? 'restoreItem' : 'deleteItem',
                target: id,
                revision: item.revision,
              })
            }
          >
            {item.deleted ? 'Восстановить' : 'Удалить'}
          </button>
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => (item.deleted ? close() : confirmRemoval(false))}
          >
            Отмена
          </button>
        </div>
      </StoreDialog>
    )
  return (
    <StoreDialog
      title={creating ? addLabels[kind] : groups[kind]}
      close={close}
      busy={update.isPending}
    >
      <form
        className="dir-form"
        onSubmit={(e) => {
          e.preventDefault()
          update.mutate({
            action: creating ? 'createItem' : 'configureItem',
            target: creating ? kind : id,
            revision: item.revision,
            value: JSON.stringify({
              setting: {
                title: name.trim(),
                price: Number(price),
                hidden,
                color,
                frameStyle,
              },
              image: image.split(',')[1],
              resetImage: background && reset,
            }),
          })
        }}
      >
        <Sample
          id={id}
          color={color}
          frameStyle={frameStyle}
          image={image}
          reset={reset}
        />
        {background ? (
          <>
            <label>
              Изображение (3:1)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={reading}
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  e.target.value = ''
                  read(true)
                  warn('')
                  try {
                    upload(await readBanner(file))
                    clear(false)
                  } catch {
                    warn('Выберите PNG, JPEG или WebP до 12 МБ.')
                  } finally {
                    read(false)
                  }
                }}
              />
            </label>
            {!custom && (image || images['shop:' + id]) && !reset && (
              <button
                type="button"
                className="store-reset"
                onClick={() => {
                  upload('')
                  clear(true)
                }}
              >
                Вернуть исходный фон
              </button>
            )}
          </>
        ) : (
          <div className="admin-row">
            <label>
              Цвет
              <input
                type="color"
                value={color || '#7dd3fc'}
                onChange={(e) => {
                  tint(e.target.value)
                  clear(false)
                }}
              />
            </label>
            {!custom && color && (
              <button
                className="store-reset"
                type="button"
                onClick={() => {
                  tint('')
                  clear(true)
                }}
              >
                Исходный цвет
              </button>
            )}
          </div>
        )}
        {custom && kind === 'frame' && (
          <label>
            Вид рамки
            <select value={frameStyle} onChange={(e) => style(e.target.value)}>
              {Object.entries(frameStyles).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Название
          <input
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Цена в поинтах
          <input
            type="number"
            min={1}
            max={1000000}
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label className="store-flag">
          <input
            type="checkbox"
            checked={!hidden}
            onChange={(e) => hide(!e.target.checked)}
          />
          В продаже
        </label>
        {!hidden ? null : (
          <small>Купленное оформление останется у владельцев.</small>
        )}
        {(error || update.error) && (
          <p role="alert">{error || update.error?.message}</p>
        )}
        <button
          type="submit"
          className="app-primary"
          disabled={
            reading ||
            update.isPending ||
            !name.trim() ||
            (creating && background && !image)
          }
        >
          {creating ? 'Создать' : 'Сохранить'}
        </button>
        {!creating && (
          <button
            type="button"
            className="store-remove"
            disabled={update.isPending || reading}
            onClick={() => confirmRemoval(true)}
          >
            <Trash2 size={16} />
            Удалить товар
          </button>
        )}
      </form>
    </StoreDialog>
  )
}

export function ShopEditor() {
  const { shop } = useAccount()
  const [kind, switchKind] = useState<Group>('background')
  const [editing, edit] = useState<Product>()
  const [message, notify] = useState('')
  const [trash, showTrash] = useState(false)
  const all = Object.entries(shop).filter(([id]) => id.startsWith(kind + ':'))
  const items = all.filter(([, item]) => item.deleted === trash)
  return (
    <>
      <Tabs<Group>
        options={groups}
        active={kind}
        change={(k) => {
          switchKind(k)
          showTrash(false)
          notify('')
        }}
      />
      <div className="admin-row">
        <CreateButton
          type="button"
          onClick={() => {
            notify('')
            showTrash(false)
            edit(newProduct(kind))
          }}
        >
          {addLabels[kind]}
        </CreateButton>
        <button
          type="button"
          className="dir-edit"
          aria-pressed={trash}
          onClick={() => {
            showTrash(!trash)
            notify('')
          }}
        >
          {trash
            ? 'К товарам'
            : 'Корзина (' + all.filter(([, item]) => item.deleted).length + ')'}
        </button>
      </div>
      {!items.length && <p>{trash ? 'Корзина пуста' : 'Пока нет товаров'}</p>}
      {message && <p role="status">{message}</p>}
      <div className="store-products">
        {items.map(([id, item]) => {
          const name = productName(id, shop)
          return (
            <button
              className="store-product"
              key={id}
              onClick={() => {
                edit({ ...item, id, name })
                notify('')
              }}
            >
              <Sample id={id} />
              <span>
                <b>{name}</b>
                <span>
                  <Coins size={16} /> {fmt(item.price)}
                </span>
              </span>
              {trash ? (
                <small>Восстановить</small>
              ) : (
                item.hidden && <small>Скрыто</small>
              )}
            </button>
          )
        })}
      </div>
      {editing && (
        <EditProduct
          item={editing}
          close={() => edit(undefined)}
          saved={() => {
            edit(undefined)
            notify('Изменения сохранены')
          }}
        />
      )}
    </>
  )
}
