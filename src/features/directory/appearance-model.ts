import { z } from 'zod'

export const frames = {
  none: 'Без рамки',
  orbit: 'Орбита',
  prism: 'Призма',
  carat: 'Карат',
  ruby: 'Рубин',
  mint: 'Мята',
  rose: 'Роза',
  frost: 'Иней',
  copper: 'Медь',
  jade: 'Нефрит',
  indigo: 'Индиго',
} as const

export const scenery = {
  moonlight: 'Лунная гавань',
  amethyst: 'Аметист',
  deco: 'Ар-деко',
  chicago: 'Чикаго',
  eclipse: 'Затмение',
  north: 'Север',
  midnight: 'Полночь',
  sakura: 'Сакура',
  dune: 'Дюны',
  silver: 'Туман',
} as const
export const backgrounds = { base: 'Без фона', ...scenery } as const
export const colors = {
  white: 'По умолчанию',
  lagoon: 'Лагуна',
  sakura: 'Сакура',
  amber: 'Янтарь',
  coral: 'Коралл',
  lilac: 'Сирень',
  mint: 'Мята',
  champagne: 'Шампанское',
  ice: 'Лёд',
  iris: 'Ирис',
  lime: 'Лайм',
} as const
export const customKey = z.string().regex(/^custom_[a-zA-Z0-9]{26}$/)
export function shopKey(names: Record<string, string>) {
  return z.union([z.enum(Object.keys(names)), customKey])
}
export type Appearance = {
  frame: string
  background: string
  nicknameColor: string
}
export const initialAppearance: Appearance = {
  frame: 'none',
  background: 'base',
  nicknameColor: 'white',
}
export const appearanceSchema = z
  .object({
    frame: shopKey(frames),
    background: shopKey(backgrounds),
    nicknameColor: shopKey(colors),
  })
  .catch(initialAppearance)

export const frameStyles: Record<string, string> = {
  solid: 'Сплошная',
  double: 'Двойная',
  dashed: 'Штриховая',
  dotted: 'Точечная',
  glow: 'С подсветкой',
}
export function frameVars(style: string) {
  const line =
    style === 'dotted' || style === 'dashed' || style === 'double'
      ? style
      : 'solid'
  return {
    '--frame-line': line,
    '--frame-width': style === 'double' ? '4px' : '2px',
    '--frame-glow': style === 'glow' ? '0 0 0.35em var(--rim)' : 'none',
  }
}
