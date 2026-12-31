import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { client } from '../games/game-api'
import { backgrounds, frames, colors, customKey } from './appearance-model'

export const categories = {
  background: { title: 'Фоны', names: backgrounds },
  frame: { title: 'Рамки', names: frames },
  nicknameColor: { title: 'Цвет ника', names: colors },
}
const item = z
  .object({
    category: z.enum(['background', 'frame', 'nicknameColor']),
    key: z.string(),
    price: z.int().positive(),
    owned: z.boolean(),
  })
  .refine(
    (i) =>
      Object.hasOwn(categories[i.category].names, i.key) ||
      customKey.safeParse(i.key).success,
  )
const shop = z.object({
  balance: z.int().nonnegative(),
  shortfall: z.int().nonnegative().default(0),
  pointsPerWin: z.int().positive(),
  items: z.array(item),
})
export type ShopItem = z.infer<typeof item>
export type Shop = z.infer<typeof shop>
export function usePlayerShop(playerId: string) {
  return useQuery({
    queryKey: ['shop', playerId],
    enabled: !!playerId,
    queryFn: async ({ signal }) => {
      const result = await client.GET('/api/v1/shop', { signal })
      if (!result.data) throw Error('Магазин недоступен')
      return shop.parse(result.data)
    },
  })
}
