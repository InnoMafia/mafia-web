import { adminPrefix } from '../access/management'
import { useState, useRef } from 'react'
import { Trash2 } from '@/components/icons'
import { client } from '../games/game-api'
import type { Club, Competition } from './api'

export function DeleteEntry({ entry }: { entry: Club | Competition }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const kind = 'kind' in entry ? entry.kind : 'clubs'
  const label = {
    clubs: 'Удалить клуб',
    ratings: 'Удалить рейтинг',
    tournaments: 'Удалить турнир',
  }[kind]
  const warning = {
    clubs:
      'Клуб и его соревнования исчезнут из каталога, адрес освободится. Участники выйдут из клуба. Завершённые игры и личная статистика сохранятся.',
    ratings:
      'Рейтинг исчезнет из каталога. Завершённые игры и личная статистика сохранятся.',
    tournaments:
      'Турнир исчезнет из каталога. Трансляция остановится. Завершённые игры и личная статистика сохранятся с прежними ограничениями видимости.',
  }[kind]
  async function remove() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const params = { path: { id: entry.id } }
      const result =
        kind === 'clubs'
          ? await client.DELETE('/api/v1/clubs/{id}', { params })
          : await client.DELETE('/api/v1/events/{id}', { params })
      if (!result.response.ok) throw Error()
      window.location.assign(adminPrefix + '/' + kind)
    } catch {
      setError('Не удалось удалить. Проверьте права и обновите страницу.')
      setBusy(false)
    }
  }
  return (
    <>
      <button
        className="dir-edit danger"
        type="button"
        aria-label={label}
        title={label}
        onClick={() => {
          setError('')
          dialog.current?.showModal()
        }}
      >
        <Trash2 size={16} />
        {label}
      </button>
      <dialog
        className="dir-dialog"
        ref={dialog}
        aria-label={label}
        onCancel={(ev) => {
          if (busy) ev.preventDefault()
        }}
      >
        <div className="dir-form">
          <h2>{label}?</h2>
          <p>
            <strong>«{entry.name}»</strong>
          </p>
          <p>{warning} Администратор сможет восстановить запись из корзины.</p>
          {error && <p role="alert">{error}</p>}
          <div className="account-actions">
            <button
              className="dir-edit"
              type="button"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Отмена
            </button>
            <button
              className="confirm-delete"
              type="button"
              disabled={busy}
              onClick={remove}
            >
              {busy ? 'Удаление…' : label}
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
