import { usePlayerShop } from './shop-api'
import { Check, RotateCcw, ShoppingBag } from '@/components/icons'
import type { ReactNode } from 'react'
import { Avatar } from '../access/account'
import type { Profile, Club } from './api'
import { PlayerCardFace, PlayerProfileCard } from './player-card'
import {
  backgrounds,
  colors,
  frames,
  freeFrames,
  freeBackgrounds,
  freeColors,
  initialAppearance,
  type Appearance,
} from './appearance-model'

const presets: Record<string, Appearance> = {
  Нуар: { frame: 'ice', background: 'don', nicknameColor: 'ice' },
  Империя: { frame: 'gold', background: 'chicago', nicknameColor: 'champagne' },
  'Багровая луна': {
    frame: 'ruby',
    background: 'eclipse',
    nicknameColor: 'coral',
  },
  Неон: { frame: 'neon', background: 'midnight', nicknameColor: 'lilac' },
  Север: { frame: 'mint', background: 'north', nicknameColor: 'mint' },
}

function Options<T extends string>({
  title,
  options,
  available,
  value,
  select,
  children,
}: {
  title: string
  options: Record<T, string>
  available: (key: T) => boolean
  value: T
  select: (key: T) => void
  children: (key: T) => ReactNode
}) {
  return (
    <div role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className="look-options">
        {(Object.keys(options) as T[]).filter(available).map((key) => (
          <button
            type="button"
            key={key}
            aria-label={options[key]}
            aria-pressed={value === key}
            onClick={() => select(key)}
          >
            {children(key)}
            <span>{options[key]}</span>
            {value === key && <Check size={14} aria-hidden />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function AppearanceEditor({
  player,
  club,
  name,
  alias,
  value,
  change,
}: {
  player: Profile
  club?: Club
  name: string
  alias: string
  value: Appearance
  change: (value: Appearance) => void
}) {
  const shop = usePlayerShop(player.id)
  const owned = (category: keyof Appearance, key: string) =>
    player.appearance[category] === key ||
    !!shop.data?.items.some(
      (item) => item.category === category && item.key === key && item.owned,
    )
  const nick = name.trim() || player.name
  const avatar = (
    <Avatar
      scope="player"
      id={player.id}
      fallback={Array.from(nick)[0]?.toUpperCase()}
    />
  )
  const draft = {
    ...player,
    name: nick,
    alias: alias || player.alias,
    appearance: value,
  }
  return (
    <div className="look-editor">
      <div className="look-shop-link">
        <a href="/shop" className="dir-edit">
          <ShoppingBag size={17} />
          Магазин
        </a>
      </div>
      {shop.isError && (
        <p role="alert">
          Не удалось загрузить покупки.{' '}
          <button
            type="button"
            className="catalog-reset"
            onClick={() => shop.refetch()}
          >
            Повторить
          </button>
        </p>
      )}
      <div className="look-preview">
        <PlayerProfileCard player={draft} preview />
        <div className="look-card dir-player-card">
          <PlayerCardFace player={draft} club={club} />
        </div>
      </div>
      <div className="look-presets" role="group" aria-label="Готовые стили">
        {Object.entries(presets).map(([label, preset]) => (
          <button
            type="button"
            key={label}
            aria-pressed={
              value.frame === preset.frame &&
              value.background === preset.background &&
              value.nicknameColor === preset.nicknameColor
            }
            onClick={() => change(preset)}
          >
            <i aria-hidden data-nick={preset.nicknameColor} />
            {label}
          </button>
        ))}
        <button type="button" onClick={() => change(initialAppearance)}>
          <RotateCcw size={14} />
          Сбросить
        </button>
      </div>
      <Options
        title="Рамка аватара"
        options={frames}
        available={(key) =>
          Object.hasOwn(freeFrames, key) || owned('frame', key)
        }
        value={value.frame}
        select={(frame) => change({ ...value, frame })}
      >
        {(frame) => (
          <span className="dir-icon" aria-hidden data-frame={frame}>
            {avatar}
          </span>
        )}
      </Options>
      <Options
        title="Фон профиля"
        options={backgrounds}
        available={(key) =>
          Object.hasOwn(freeBackgrounds, key) || owned('background', key)
        }
        value={value.background}
        select={(background) => change({ ...value, background })}
      >
        {(background) => (
          <span className="look-thumb" data-background={background} />
        )}
      </Options>
      <Options
        title="Цвет ника"
        options={colors}
        available={(key) =>
          Object.hasOwn(freeColors, key) || owned('nicknameColor', key)
        }
        value={value.nicknameColor}
        select={(nicknameColor) => change({ ...value, nicknameColor })}
      >
        {(color) => <strong data-nick={color}>{nick}</strong>}
      </Options>
    </div>
  )
}
