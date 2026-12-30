import { z } from 'zod'

export const freeFrames = {
  none: 'Без рамки',
  ice: 'Лёд',
  gold: 'Золото',
  ruby: 'Рубин',
  neon: 'Неон',
  mint: 'Мята',
} as const
export const frames = {
  ...freeFrames,
  orbit: 'Орбита',
  prism: 'Призма',
  carat: 'Карат',
} as const
export const freeBackgrounds = {
  base: 'Без фона',
  don: 'Дон',
  chicago: 'Чикаго',
  eclipse: 'Затмение',
  midnight: 'Полночь',
  north: 'Север',
} as const
export const backgrounds = {
  ...freeBackgrounds,
  moonlight: 'Лунная гавань',
  amethyst: 'Аметист',
  deco: 'Ар-деко',
} as const
export const freeColors = {
  white: 'Белый',
  ice: 'Ледяной',
  champagne: 'Шампанское',
  coral: 'Коралловый',
  lilac: 'Сиреневый',
  mint: 'Мятный',
} as const
export const colors = {
  ...freeColors,
  lagoon: 'Лагуна',
  sakura: 'Сакура',
  amber: 'Янтарь',
} as const
export type Appearance = {
  frame: keyof typeof frames
  background: keyof typeof backgrounds
  nicknameColor: keyof typeof colors
}
export const initialAppearance: Appearance = {
  frame: 'none',
  background: 'base',
  nicknameColor: 'white',
}
export const appearanceSchema = z
  .object({
    frame: z.literal(Object.keys(frames) as Appearance['frame'][]),
    background: z.literal(
      Object.keys(backgrounds) as Appearance['background'][],
    ),
    nicknameColor: z.literal(
      Object.keys(colors) as Appearance['nicknameColor'][],
    ),
  })
  .catch(initialAppearance)
