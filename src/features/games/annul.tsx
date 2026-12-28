import { useMutation, useQueryClient } from '@tanstack/react-query'
import { client, type GameSummary } from './game-api'
import { useRef } from 'react'
export function Annul({ game }: { game: GameSummary }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cache = useQueryClient()
  const label = game.excluded ? 'Вернуть в зачёт' : 'Аннулировать'
  const mutation = useMutation({
    mutationFn: async (reason: string) => {
      const response = await client.POST('/api/v1/admin', {
        body: {
          action: game.excluded ? 'include' : 'exclude',
          target: game.id,
          revision: game.revision,
          reason,
        },
      })
      if (!response.response.ok)
        throw Error(
          response.error?.message || 'Проверьте права и обновите страницу',
        )
    },
    onSuccess: async () => {
      dialog.current?.close()
      await Promise.all(
        ['games', 'directory', 'tournament', 'clubLog', 'admin'].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      )
    },
  })
  return (
    <>
      <button
        className="dir-edit"
        type="button"
        onClick={() => {
          mutation.reset()
          dialog.current?.showModal()
        }}
      >
        {label}
      </button>
      <dialog className="dir-dialog" ref={dialog} aria-label={label}>
        <form
          className="dir-form"
          onSubmit={(ev) => {
            ev.preventDefault()
            mutation.mutate(
              String(new FormData(ev.currentTarget).get('reason')).trim(),
            )
          }}
        >
          <h2>
            {label} игру № {game.number}?
          </h2>
          <p>
            {game.excluded
              ? 'Игра снова будет учтена в статистике.'
              : 'Протокол сохранится. Игра перестанет влиять на статистику.'}
          </p>
          {game.annulReason && <p>Последняя причина · {game.annulReason}</p>}
          <label>
            Причина
            <textarea required minLength={3} maxLength={300} name="reason" />
          </label>
          {mutation.error && <p role="alert">{mutation.error.message}</p>}
          <div className="account-actions">
            <button
              type="button"
              className="dir-edit"
              onClick={() => dialog.current?.close()}
            >
              Отмена
            </button>
            <button
              type="submit"
              className="dir-edit danger"
              disabled={mutation.isPending}
            >
              {label}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
