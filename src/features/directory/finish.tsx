import { eventRight } from '../access/management'
import { useManagement } from '../access/account'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { client } from '../games/game-api'
import type { Competition } from './api'
import type { Props } from './tournament-api'

export function RatingStatus({ event }: { event: Competition }) {
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async () => {
      const res = await client.POST('/api/v1/ratings/{event_id}/status', {
        params: { path: { event_id: event.id } },
        body: { action: event.closed ? 'reopen' : 'finish' },
      })
      if (!res.response.ok)
        throw Error(res.error?.message || 'Не удалось изменить статус рейтинга')
    },
    onSuccess: async () => {
      await Promise.all(
        ['directory', 'games'].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      )
    },
  })
  const label = event.closed ? 'Возобновить рейтинг' : 'Завершить рейтинг'
  return (
    <>
      <button
        className="dir-edit"
        type="button"
        disabled={mutation.isPending}
        onClick={() => {
          if (
            window.confirm(
              event.closed
                ? 'Возобновить рейтинг и разрешить новые игры?'
                : 'Завершить рейтинг? Он исчезнет с главной. Таблица и игры сохранятся в архиве.',
            )
          )
            mutation.mutate()
        }}
      >
        {label}
      </button>
      {mutation.isError && <span role="alert">{mutation.error.message}</span>}
    </>
  )
}

export function TournamentStatus({
  c,
  e,
  save,
  busy = false,
}: Pick<Props, 'c' | 'e' | 'save'> & { busy?: boolean }) {
  const u = useManagement()
  if (!eventRight(u, e.id, 'finish')) return null
  return (
    <button
      type="button"
      className="dir-edit"
      disabled={busy}
      onClick={() => {
        if (
          window.confirm(
            c.Closed
              ? 'Возобновить турнир и разрешить изменения?'
              : 'Зафиксировать итоговые места и завершить турнир? Он исчезнет с главной. Таблица и игры сохранятся в архиве.',
          )
        )
          void save(c.Closed ? 'reopen' : 'finish')
      }}
    >
      {c.Closed ? 'Возобновить турнир' : 'Завершить турнир'}
    </button>
  )
}
