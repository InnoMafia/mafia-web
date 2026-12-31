import { ClubShop, offer } from './club-shop'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { client } from '../games/game-api'
import type { Club } from './api'

const treasury = z.object({
  balance: z.int().nonnegative(),
  styles: z.array(offer),
})
export function ClubTreasury({ club }: { club: Club }) {
  const query = useQuery({
    queryKey: ['treasury', club.id],
    queryFn: async ({ signal }) => {
      const result = await client.GET('/api/v1/clubs/{id}/treasury', {
        params: { path: { id: club.id } },
        signal,
      })
      if (!result.data) throw Error('Казна недоступна')
      return treasury.parse(result.data)
    },
    retry: false,
  })
  if (query.isPending) return <p className="dir-empty">Загрузка казны…</p>
  if (query.isError)
    return (
      <div className="dir-empty" role="alert">
        Не удалось загрузить казну.{' '}
        <button
          className="catalog-reset"
          type="button"
          onClick={() => query.refetch()}
        >
          Повторить
        </button>
      </div>
    )
  return (
    <ClubShop
      club={club}
      items={query.data.styles}
      balance={query.data.balance}
    />
  )
}
