import { useAccount } from '../access/account'
import { useRef, useState } from 'react'
import { Plus, Pencil, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { methods, save, type Club, type Profile, type Section } from './api'
const actions = {
  clubs: 'Создать клуб',
  players: 'Добавить игрока',
  ratings: 'Создать рейтинг',
  tournaments: 'Создать турнир',
}
export function Editor({
  kind,
  clubs,
  record,
  clubId,
}: {
  kind: Section
  clubs: Club[]
  record?: Club | Profile
  clubId?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [alias, setAlias] = useState(record?.alias ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const player = kind === 'players'
  const u = useAccount()
  if (!u.id) return null
  if (kind === 'players' && !u.admin && (!record || record.id !== u.id))
    return null
  if (kind === 'clubs' && record && !u.clubs[record.id]) return null
  if (kind === 'ratings' || kind === 'tournaments') {
    clubs = clubs.filter(
      (c) => u.clubs[c.id] || (kind === 'ratings' && u.clubJudge[c.id]),
    )
    if (!clubs.length || (clubId && !clubs.some((c) => c.id === clubId)))
      return null
  }
  const action = record ? 'Редактировать' : actions[kind]
  return (
    <>
      <Button
        className={record ? 'dir-edit' : 'app-primary'}
        onClick={() => dialog.current?.showModal()}
      >
        {record ? <Pencil /> : <Plus />}
        {action}
      </Button>
      <dialog ref={dialog} className="dir-dialog" aria-label={action}>
        <form
          className="dir-form"
          onSubmit={async (ev) => {
            ev.preventDefault()
            if (busy) return
            setBusy(true)
            setError('')
            try {
              window.location.assign(
                await save(kind, new FormData(ev.currentTarget), record),
              )
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Ошибка сохранения')
              setBusy(false)
            }
          }}
        >
          <div className="dir-line">
            <h2>{action}</h2>
            <button
              type="button"
              aria-label="Закрыть"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <label>
            {player ? 'Ник' : 'Название'}
            <input
              name="name"
              required
              maxLength={player ? 40 : kind === 'clubs' ? 80 : 100}
              defaultValue={record?.name}
            />
          </label>
          {(player || kind === 'clubs') && (
            <>
              <label>
                Alias
                <input
                  name="alias"
                  aria-label="Alias"
                  placeholder={player ? 'impulse' : 'innomafia'}
                  required
                  pattern="[a-zA-Z0-9_]{3,24}"
                  title="От 3 до 24 символов. Латиница, цифры и подчёркивание"
                  value={alias}
                  readOnly={!!record}
                  onChange={(ev) =>
                    setAlias(ev.target.value.replace(/^@/, '').toLowerCase())
                  }
                />
                <small>
                  innomafia.ru/{kind}/{alias || '…'}
                </small>
              </label>
              <label>
                Город
                <input name="city" maxLength={80} defaultValue={record?.city} />
              </label>
            </>
          )}
          {kind === 'clubs' ? (
            <label>
              Описание
              <textarea
                name="description"
                rows={3}
                maxLength={1000}
                defaultValue={
                  record && 'description' in record ? record.description : ''
                }
              />
            </label>
          ) : player && !u.admin && record && 'clubId' in record ? (
            <input type="hidden" name="clubId" value={record.clubId} />
          ) : (
            <label>
              Клуб
              <select
                name="clubId"
                required={!player}
                defaultValue={
                  record && 'clubId' in record
                    ? record.clubId
                    : (clubId ?? (player ? '' : clubs[0]?.id))
                }
              >
                {player && <option value="">Без клуба</option>}
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.alias}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === 'ratings' && (
            <>
              <label>
                Способ подсчёта
                <select name="method">
                  {Object.entries(methods).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Минимум игр
                <input
                  type="number"
                  name="minimum"
                  required
                  min={0}
                  defaultValue={0}
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" className="app-primary" disabled={busy}>
            {record ? 'Сохранить' : action}
          </Button>
        </form>
      </dialog>
    </>
  )
}
